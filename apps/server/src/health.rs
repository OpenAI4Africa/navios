use axum::{extract::State, http::StatusCode, Json};
use serde::Serialize;
use std::time::Duration;

use crate::cache::CacheStats;
use crate::state::SharedState;

#[derive(Serialize)]
pub struct HealthResponse {
    pub status: &'static str,
    pub version: &'static str,
    pub services: ServiceStatus,
}

#[derive(Serialize)]
pub struct ServiceStatus {
    pub valhalla: bool,
    pub nominatim: bool,
    pub photon: bool,
}

pub async fn health(State(state): State<SharedState>) -> Json<HealthResponse> {
    let valhalla_ping = format!(
        "{}/status",
        state.config.valhalla_url.first().cloned().unwrap_or_default()
    );
    let nominatim_ping = format!(
        "{}/status.php",
        state.config.nominatim_url.first().cloned().unwrap_or_default()
    );
    let photon_ping = format!(
        "{}/api?q=ping&limit=1",
        state.config.photon_url.first().cloned().unwrap_or_default()
    );

    let (valhalla, nominatim, photon) = tokio::join!(
        ping(&state.http, &valhalla_ping),
        ping(&state.http, &nominatim_ping),
        ping(&state.http, &photon_ping),
    );

    let all_up = valhalla && nominatim && photon;

    Json(HealthResponse {
        status: if all_up { "healthy" } else { "degraded" },
        version: env!("CARGO_PKG_VERSION"),
        services: ServiceStatus {
            valhalla,
            nominatim,
            photon,
        },
    })
}

pub async fn ready(State(state): State<SharedState>) -> StatusCode {
    let valhalla_ping = format!(
        "{}/status",
        state.config.valhalla_url.first().cloned().unwrap_or_default()
    );
    let nominatim_ping = format!(
        "{}/status.php",
        state.config.nominatim_url.first().cloned().unwrap_or_default()
    );
    let photon_ping = format!(
        "{}/api?q=ping&limit=1",
        state.config.photon_url.first().cloned().unwrap_or_default()
    );

    let (v, n, p) = tokio::join!(
        ping(&state.http, &valhalla_ping),
        ping(&state.http, &nominatim_ping),
        ping(&state.http, &photon_ping),
    );

    if v && n && p {
        StatusCode::OK
    } else {
        StatusCode::SERVICE_UNAVAILABLE
    }
}

pub async fn cache_stats(State(state): State<SharedState>) -> Json<CacheStats> {
    Json(state.cache.stats())
}

pub async fn clear_cache(State(state): State<SharedState>) -> StatusCode {
    state.cache.clear();
    StatusCode::NO_CONTENT
}

async fn ping(client: &reqwest::Client, url: &str) -> bool {
    client
        .get(url)
        .timeout(Duration::from_secs(5))
        .send()
        .await
        .map(|r| r.status().is_success() || r.status().is_redirection())
        .unwrap_or(false)
}
