mod routes;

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
        .acquire_timeout(Duration::from_secs(3))
        .connect_with(options)
        .await?;
    let migrations = Path::new(if cloud { "." } else { env!("CARGO_MANIFEST_DIR") }).join("migrations");
    sqlx::migrate::Migrator::new(migrations).await?.run(&pool).await?;
    if cloud {
        sqlx::raw_sql(include_str!("../seeds/pune.sql")).execute(&pool).await?;
    }
    println!("VibeLens ready at http://{}", listener.local_addr()?);
    axum::serve(listener, routes::router(pool, token)).await?;
    Ok(())
}
