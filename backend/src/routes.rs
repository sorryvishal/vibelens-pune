use axum::{
    Json, Router,
    extract::{DefaultBodyLimit, Path, Query, State},
    http::StatusCode,
    middleware,
    response::{IntoResponse, Response},
    routing::{get, post},
};
use serde::Deserialize;
use serde_json::{Value, json};
use sqlx::PgPool;
mod social;

async fn guard(
    State(token): State<String>,
    request: axum::extract::Request,
    next: middleware::Next,
) -> Response {
    let headers = request.headers();
    let mut response = if headers.get("authorization").is_none_or(|h| h.as_bytes() != token.as_bytes()) {
        error(StatusCode::UNAUTHORIZED, "Local proxy required").into_response()
    } else if headers.contains_key("origin") || headers.contains_key("cookie") {
        error(StatusCode::FORBIDDEN, "Browser access requires the local website").into_response()
    } else {
        next.run(request).await
    };
    response.headers_mut().insert("cache-control", "no-store".parse().unwrap());
    response.headers_mut().insert("x-content-type-options", "nosniff".parse().unwrap());
    response
}

pub fn router(pool: PgPool, token: String, config: crate::auth::Config) -> Router {
    Router::new()
        .route("/api/account/{action}",post(crate::auth::handle))
        .layer(axum::Extension(config.clone()))
        .route("/api/health", get(health))
        .route("/api/venues/{id}/checkins", get(social::reports).post(social::report))
        .route("/api/rooms", post(social::create))
        .route("/api/rooms/{code}",get(social::room))
        .route("/api/rooms/{code}/members",post(social::join))
        .route("/api/venues", get(list))
        .route("/api/venues/{id}", get(detail))
        .route("/api/venues/{id}/observations", post(observe))
        .layer(axum::Extension(config.enabled))
        .layer(DefaultBodyLimit::max(8192))
        .layer(middleware::map_response(json_errors))
        .layer(middleware::from_fn_with_state(format!("Bearer {token}"), guard))
        .with_state(pool)
}

// Keep extractor rejections in JSON without echoing submitted notes or query values.
async fn json_errors(response: Response) -> Response {
    let status = response.status();
    if status.is_client_error()
        && response.headers().get("content-type").is_none_or(|v| v != "application/json")
    {
        let message = match status {
            StatusCode::BAD_REQUEST => "Invalid path, filters or JSON",
            StatusCode::UNPROCESSABLE_ENTITY => "Invalid observation fields",
            StatusCode::UNSUPPORTED_MEDIA_TYPE => "Send application/json",
            _ => status.canonical_reason().unwrap_or("Invalid request"),
        };
        return error(status, message).into_response();
    }
    response
}

type Error = (StatusCode, Json<Value>);
type Result<T> = std::result::Result<T, Error>;

fn error(status: StatusCode, message: &str) -> Error {
    (status, Json(json!({"error": message})))
}

fn database_error(err: sqlx::Error) -> Error {
    match err {
        sqlx::Error::RowNotFound => error(StatusCode::NOT_FOUND, "Venue not found"),
        sqlx::Error::Database(ref e) if e.is_foreign_key_violation() => {
            error(StatusCode::NOT_FOUND, "Venue not found")
        }
        _ => error(StatusCode::SERVICE_UNAVAILABLE, "Database unavailable"),
    }
}

async fn health(State(pool): State<PgPool>) -> Result<Json<Value>> {
    sqlx::query("SELECT 1").execute(&pool).await.map_err(database_error)?;
    Ok(Json(json!({"status":"ok"})))
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Filters {
    area: Option<String>,
    category: Option<String>,
    max_budget: Option<i32>,
}

async fn list(State(pool): State<PgPool>, Query(f): Query<Filters>) -> Result<Json<Vec<Value>>> {
    let area = f.area.as_deref().map(str::trim);
    if area == Some("") || f.max_budget.is_some_and(|b| b < 0)
        || !matches!(f.category.as_deref(), None | Some("cafe" | "food" | "movie" | "hangout"))
    {
        return Err(error(StatusCode::BAD_REQUEST, "Invalid area, category or budget"));
    }
    // Venue reads exclude travel. Fares can be stored separately by explicit account sync.
    let venues = sqlx::query_scalar::<_, Value>(
        "SELECT to_jsonb(v) FROM venues v
         WHERE ($1::text IS NULL OR area = $1)
           AND ($2::text IS NULL OR category = $2)
           AND ($3::integer IS NULL OR avg_spend_inr IS NULL OR avg_spend_inr <= $3)
         ORDER BY name, id",
    )
    .bind(area)
    .bind(f.category)
    .bind(f.max_budget)
    .fetch_all(&pool)
    .await
    .map_err(database_error)?;
    Ok(Json(venues))
}

async fn detail(State(pool): State<PgPool>, Path(id): Path<i64>) -> Result<Json<Value>> {
    let venue = sqlx::query_scalar::<_, Value>(
        "SELECT to_jsonb(v) || jsonb_build_object('observations', COALESCE(
            (SELECT jsonb_agg(o ORDER BY observed_at DESC, id DESC) FROM
                (SELECT * FROM observations WHERE venue_id = $1
                 ORDER BY observed_at DESC, id DESC LIMIT 20) o), '[]'::jsonb))
         FROM venues v WHERE v.id = $1",
    )
    .bind(id)
    .fetch_one(&pool)
    .await
    .map_err(database_error)?;
    Ok(Json(venue))
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Observation {
    crowd_level: Option<i16>,
    actual_spend_inr: Option<i32>,
    note: Option<String>,
}

async fn observe(
    State(pool): State<PgPool>,
    Path(id): Path<i64>,
    Json(input): Json<Observation>,
) -> Result<Response> {
    if (input.crowd_level.is_none() && input.actual_spend_inr.is_none()
        && input.note.as_deref().is_none_or(|note| note.trim().is_empty()))
        || input.crowd_level.is_some_and(|level| !(1..=5).contains(&level))
        || input.actual_spend_inr.is_some_and(|n| n < 0)
        || input.note.as_ref().is_some_and(|s| s.chars().count() > 280 || s.contains('\0'))
    {
        return Err(error(StatusCode::UNPROCESSABLE_ENTITY, "Invalid visit, crowd, spend or note"));
    }
    let saved = sqlx::query_scalar::<_, Value>(
        "INSERT INTO observations AS o (venue_id, observed_at, crowd_level, actual_spend_inr, note)
         VALUES ($1, CURRENT_TIMESTAMP, $2, $3, $4) RETURNING to_jsonb(o)",
    )
    .bind(id)
    .bind(input.crowd_level)
    .bind(input.actual_spend_inr)
    .bind(input.note)
    .fetch_one(&pool)
    .await
    .map_err(database_error)?;
    Ok((StatusCode::CREATED, Json(saved)).into_response())
}
