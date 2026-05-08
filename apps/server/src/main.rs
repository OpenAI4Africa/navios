mod cache;
mod config;
mod health;
mod proxy;
mod state;
mod tiles;

use std::sync::Arc;
use std::time::Duration;

use axum::{
    extract::{Request, State},
    http::{header, HeaderValue, Method, StatusCode},
    middleware::{self, Next},
    response::Response,
    Router,
};
use clap::Parser;
use tower::limit::ConcurrencyLimitLayer;
use tower_http::{
    compression::CompressionLayer,
    cors::CorsLayer,
    limit::RequestBodyLimitLayer,
    trace::TraceLayer,
};
use tracing_subscriber::EnvFilter;

use cache::GeoCache;
use config::Config;
use state::{AppState, SharedState};

async fn require_admin_token(
    State(state): State<SharedState>,
    req: Request,
    next: Next,
) -> Result<Response, StatusCode> {
    match &state.config.admin_token {
        Some(token) if !token.is_empty() => {
            let auth = req
                .headers()
                .get(header::AUTHORIZATION)
                .and_then(|v| v.to_str().ok())
                .unwrap_or_default();

            if auth == format!("Bearer {token}") {
                Ok(next.run(req).await)
            } else {
                Err(StatusCode::UNAUTHORIZED)
            }
        }
        _ => Ok(next.run(req).await),
    }
}

fn build_cors(origins: &[String]) -> CorsLayer {
    let cors = CorsLayer::new()
        .allow_methods([Method::GET, Method::POST, Method::DELETE, Method::OPTIONS])
        .allow_headers([header::CONTENT_TYPE, header::AUTHORIZATION]);

    if origins.is_empty() {
        cors.allow_origin(tower_http::cors::Any)
    } else {
        let allowed: Vec<HeaderValue> = origins
            .iter()
            .filter_map(|o| o.parse().ok())
            .collect();
        cors.allow_origin(allowed)
    }
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let config = Config::parse();

    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env().unwrap_or_else(|_| "navios=info,tower_http=info".into()),
        )
        .init();

    if config.admin_token.is_none() {
        tracing::warn!("NAVIOS_ADMIN_TOKEN is not set — admin endpoints (cache clear) are unprotected");
    }

    let bind = config.bind;

    let http = reqwest::Client::builder()
        .timeout(Duration::from_secs(30))
        .pool_max_idle_per_host(10)
        .gzip(true)
        .user_agent("navios-server/0.1")
        .build()?;

    let cache = GeoCache::new(config.cache_max_size, config.cache_ttl_secs);
    let cors = build_cors(&config.cors_origins);

    let state = Arc::new(AppState {
        config,
        http,
        cache,
    });

    let admin_routes = Router::new()
        .route("/cache/stats", axum::routing::get(health::cache_stats))
        .route("/cache", axum::routing::delete(health::clear_cache))
        .route_layer(middleware::from_fn_with_state(state.clone(), require_admin_token));

    let app = Router::new()
        .route("/route", axum::routing::post(proxy::valhalla::route))
        .route("/geocode", axum::routing::get(proxy::nominatim::geocode))
        .route("/reverse", axum::routing::get(proxy::nominatim::reverse))
        .route(
            "/autocomplete",
            axum::routing::get(proxy::photon::autocomplete),
        )
        .route("/tiles/{z}/{x}/{y}", axum::routing::get(tiles::get_tile))
        .route("/health", axum::routing::get(health::health))
        .route("/ready", axum::routing::get(health::ready))
        .merge(admin_routes)
        .layer(RequestBodyLimitLayer::new(16 * 1024))
        .layer(ConcurrencyLimitLayer::new(200))
        .layer(CompressionLayer::new())
        .layer(cors)
        .layer(TraceLayer::new_for_http())
        .with_state(state);

    tracing::info!("navios listening on {bind}");
    let listener = tokio::net::TcpListener::bind(bind).await?;
    axum::serve(listener, app).await?;

    Ok(())
}
