mod routes;
mod auth;

use sqlx::postgres::{PgConnectOptions, PgPoolOptions, PgSslMode};
use std::{env, path::Path, time::Duration};
use tokio::net::TcpListener;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let token = env::var("VIBELENS_PROXY_TOKEN")?;
    if token.len() < 32 { return Err("Missing local proxy credential".into()); }
    let database = env::var("VIBELENS_DB").unwrap_or_else(|_| "vibelens_api".into());
    if database != "vibelens_api" && !database.starts_with("vibelens_test_") {
        return Err("Refusing to migrate an unmanaged database".into());
    }
    let cloud = env::var("VIBELENS_HOSTED").as_deref() == Ok("1");
    let options = if cloud {
        env::var("DATABASE_URL")?.parse::<PgConnectOptions>()
            .map_err(|_| "Invalid PostgreSQL configuration")?
            .ssl_mode(PgSslMode::VerifyFull)
    } else {
        PgConnectOptions::new_without_pgpass()
        .host("127.0.0.1")
        .port(5432)
        .ssl_mode(PgSslMode::Disable)
        .username("vibelens")
        .database(&database)
        .password(&env::var("VIBELENS_DB_PASSWORD")?)
    };
    let port: u16 = env::var("VIBELENS_PORT").unwrap_or_else(|_| "8787".into()).parse()?;
    let listener = TcpListener::bind(("127.0.0.1", port)).await?;
    let pool = PgPoolOptions::new()
        .max_connections(5)
        .acquire_timeout(Duration::from_secs(if cloud { 30 } else { 3 }))
        .connect_with(options)
        .await.map_err(|err| {
            let reason = match err {
                sqlx::Error::PoolTimedOut => "timeout",
                sqlx::Error::Tls(_) => "TLS verification failure",
                sqlx::Error::Database(_) => "database rejected connection",
                sqlx::Error::Io(_) => "network error",
                _ => "connection failed",
            };
            format!("PostgreSQL startup: {reason}")
        })?;
    let migrations = Path::new(if cloud { "." } else { env!("CARGO_MANIFEST_DIR") }).join("migrations");
    let isolated = !cloud && database.strip_prefix("vibelens_test_").is_some_and(|id| id.len()==32 && id.bytes().all(|c| c.is_ascii_hexdigit()));
    if isolated {
        sqlx::migrate::Migrator::new(migrations).await
            .map_err(|_| "Unable to load migrations")?
            .run(&pool).await.map_err(|_| "PostgreSQL migration failed")?;
    }
    let accounts:bool=sqlx::query_scalar("SELECT to_regclass('account_data') IS NOT NULL AND to_regclass('sessions') IS NOT NULL").fetch_one(&pool).await?;
    if cloud {
        sqlx::raw_sql(include_str!("../seeds/pune.sql")).execute(&pool).await
            .map_err(|_| "Venue seed failed")?;
    }
    let auth=auth::Config::new(accounts,isolated);
    let cleanup=pool.clone();
    tokio::spawn(async move {
        loop {
            if accounts {
                for query in ["DELETE FROM sessions WHERE expires_at<=now()", "DELETE FROM account_tokens WHERE expires_at<=now()", "DELETE FROM auth_rate_limits WHERE expires_at<=now()"] {
                    if sqlx::query(query).execute(&cleanup).await.is_err(){ eprintln!("Account cleanup failed"); }
                }
            }
            for statement in ["DELETE FROM plan_rooms WHERE expires_at<=now()", "DELETE FROM public_checkins WHERE reported_at<now()-interval '30 days'"] {
                if sqlx::query(statement).execute(&cleanup).await.is_err(){eprintln!("Scheduled cleanup failed");}
            }
            tokio::time::sleep(Duration::from_secs(3600)).await;
        }
    });
    println!("VibeLens ready at http://{}", listener.local_addr()?);
    axum::serve(listener, routes::router(pool, token, auth)).await?;
    Ok(())
}
