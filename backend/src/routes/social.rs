use super::*;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Report {
    seating: String,
    conversation: Option<String>,
    outdoor_quieter: Option<bool>,
    spend: Option<i32>,
    consent: bool,
}

pub(super) async fn reports(State(pool): State<PgPool>, Path(id): Path<i64>) -> Result<Json<Vec<Value>>> {
    let rows = sqlx::query_scalar("SELECT jsonb_build_object('reported_at',reported_at,'seating',seating,
        'conversation',conversation,'outdoor_quieter',outdoor_quieter,'spend',spend)
        FROM public_checkins c
        WHERE venue_id=$1 AND reported_at<=now() AND reported_at>now()-interval '30 days' ORDER BY reported_at DESC LIMIT 100")
        .bind(id).fetch_all(&pool).await.map_err(database_error)?;
    Ok(Json(rows))
}

pub(super) async fn report(State(pool): State<PgPool>, Path(id): Path<i64>, Json(r): Json<Report>) -> Result<Json<Value>> {
    if !r.consent || !matches!(r.seating.as_str(),"Empty"|"Comfortable"|"Packed")
        || !matches!(r.conversation.as_deref(),None|Some("Quiet"|"Lively"|"Loud")) || r.spend.is_some_and(|v|v<0) {
        return Err(error(StatusCode::UNPROCESSABLE_ENTITY,"Invalid check-in"));
    }
    sqlx::query("INSERT INTO public_checkins (venue_id,seating,conversation,outdoor_quieter,spend) VALUES ($1,$2,$3,$4,$5)")
        .bind(id).bind(r.seating).bind(r.conversation).bind(r.outdoor_quieter).bind(r.spend)
        .execute(&pool).await.map_err(database_error)?;
    Ok(Json(json!({"posted":true})))
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct NewRoom {title:String}

pub(super) async fn create(State(pool): State<PgPool>,axum::Extension(enabled):axum::Extension<bool>,Json(room):Json<NewRoom>) -> Result<Json<Value>> {
    let title=room.title.trim();
    if !(1..=60).contains(&title.chars().count()){return Err(error(StatusCode::UNPROCESSABLE_ENTITY,"Invalid title"))}
    let code:String=sqlx::query_scalar("INSERT INTO plan_rooms(code,title) VALUES (replace(gen_random_uuid()::text,'-',''),$1) RETURNING code")
        .bind(title).fetch_one(&pool).await.map_err(database_error)?;
    if enabled {
        sqlx::query("INSERT INTO room_permissions(room,access) VALUES($1,'join')").bind(&code).execute(&pool).await.map_err(database_error)?;
    }
    Ok(Json(json!({"code":code})))
}

pub(super) async fn room(State(pool): State<PgPool>, Path(code):Path<String>,axum::Extension(enabled):axum::Extension<bool>) -> Result<Json<Value>> {
    let mut access="join";
    let mut viewer=None;
    let mut actual=code.clone();
    if enabled {
        if let Some((room,view,policy))=sqlx::query_as::<_,(String,String,String)>("SELECT room,view_code,access FROM room_permissions WHERE room=$1 OR view_code=$1")
            .bind(&code).fetch_optional(&pool).await.map_err(database_error)? {
            if view==code || policy=="view" {access="view"} else {viewer=Some(view)}
            actual=room;
        }
    }
    let mut data:Value=sqlx::query_scalar("SELECT jsonb_build_object('title',title,'expires',expires_at,'members',
        COALESCE((SELECT jsonb_agg(jsonb_build_object('nickname',nickname,'budget',budget,
            'area',area,'category',category,'vibe',vibe,'vote',vote) ORDER BY nickname)
        FROM plan_members m WHERE room=code),'[]'::jsonb)) FROM plan_rooms WHERE code=$1 AND expires_at>now()")
        .bind(actual).fetch_one(&pool).await.map_err(database_error)?;
    data["access"]=json!(access);
    data["viewCode"]=json!(viewer);
    Ok(Json(data))
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Member {
    key:String, nickname:String, budget:i32, area:String, category:String, vibe:String, vote:Option<i64>
}

pub(super) async fn join(State(pool): State<PgPool>, Path(code):Path<String>, axum::Extension(enabled):axum::Extension<bool>,Json(m):Json<Member>) -> Result<Json<Value>> {
    if !(1..=24).contains(&m.nickname.trim().chars().count()) || m.budget<0 || m.area.len()>50
        || !matches!(m.category.as_str(),""|"food"|"cafe"|"movie"|"hangout")
        || !matches!(m.vibe.as_str(),""|"Quiet"|"Lively"|"Loud")
        || m.key.len()!=32 || !m.key.bytes().all(|b|b.is_ascii_hexdigit()&&!b.is_ascii_uppercase()){
        return Err(error(StatusCode::UNPROCESSABLE_ENTITY,"Invalid choices"))
    }
    let mut tx=pool.begin().await.map_err(database_error)?;
    sqlx::query("SELECT code FROM plan_rooms WHERE code=$1 AND expires_at>now() FOR UPDATE")
        .bind(&code).fetch_one(&mut *tx).await.map_err(database_error)?;
    if enabled && sqlx::query_scalar::<_,bool>("SELECT EXISTS(SELECT 1 FROM room_permissions WHERE room=$1 AND access='view')")
        .bind(&code).fetch_one(&mut *tx).await.map_err(database_error)? {
        return Err(error(StatusCode::FORBIDDEN,"View only"));
    }
    let others:i64=sqlx::query_scalar("SELECT count(*) FROM plan_members WHERE room=$1 AND member_key<>$2")
        .bind(&code).bind(&m.key).fetch_one(&mut *tx).await.map_err(database_error)?;
    if others>=20{return Err(error(StatusCode::CONFLICT,"Room full"))}
    // The room lock serializes preference changes. Check the incoming preferences
    // and all other members together. Individual travel fares are not part of the room.
    if let Some(vote) = m.vote {
        let eligible: bool = sqlx::query_scalar(
            "SELECT EXISTS(SELECT 1 FROM venues v
             WHERE v.id=$1 AND v.avg_spend_inr <= $2
             AND ($3='' OR v.area=$3) AND ($4='' OR v.category=$4)
             AND NOT EXISTS(SELECT 1 FROM plan_members p
                 WHERE p.room=$5 AND p.member_key<>$6 AND (
                    p.budget<v.avg_spend_inr OR (p.area<>'' AND p.area<>v.area)
                    OR (p.category<>'' AND p.category<>v.category))))")
            .bind(vote).bind(m.budget).bind(&m.area).bind(&m.category)
            .bind(&code).bind(&m.key).fetch_one(&mut *tx).await.map_err(database_error)?;
        if !eligible {
            return Err(error(StatusCode::UNPROCESSABLE_ENTITY, "Vote outside shared preferences"));
        }
    }
    sqlx::query("INSERT INTO plan_members(room,member_key,nickname,budget,area,category,vibe,vote)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(room,member_key) DO UPDATE SET
        nickname=$3,budget=$4,area=$5,category=$6,vibe=$7,vote=$8")
        .bind(code).bind(m.key).bind(m.nickname.trim()).bind(m.budget).bind(m.area).bind(m.category)
        .bind(m.vibe).bind(m.vote).execute(&mut *tx).await.map_err(database_error)?;
    tx.commit().await.map_err(database_error)?;
    Ok(Json(json!({"joined":true})))
}
