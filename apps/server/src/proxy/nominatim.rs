use axum::{
    extract::{Query, State},
    http::StatusCode,
    Json,
};
use serde::Deserialize;
use serde_json::Value;

use crate::state::SharedState;

const MAX_QUERY_LENGTH: usize = 500;
const MAX_LIMIT: u32 = 50;

#[derive(Deserialize)]
pub struct GeocodeParams {
    q: String,
    #[serde(default = "default_limit")]
    limit: u32,
}

#[derive(Deserialize)]
pub struct ReverseParams {
    lat: f64,
    lon: f64,
}

fn default_limit() -> u32 {
    1
}

pub async fn geocode(
    State(state): State<SharedState>,
    Query(params): Query<GeocodeParams>,
) -> Result<Json<Value>, (StatusCode, String)> {
    if params.q.len() > MAX_QUERY_LENGTH {
        return Err((StatusCode::BAD_REQUEST, "query too long".into()));
    }
    let limit = params.limit.min(MAX_LIMIT);

    let cache_key = format!("fwd:{}:{}", params.q.to_lowercase().trim(), limit);

    if let Some(hit) = state.cache.get_geocode(&cache_key).await {
        return serde_json::from_str(&hit)
            .map(Json)
            .map_err(|_| (StatusCode::INTERNAL_SERVER_ERROR, "cache deserialization error".into()));
    }

    for base in &state.config.nominatim_url {
        match forward_geocode(&state.http, base, &params.q, limit).await {
            Ok(value) => {
                state
                    .cache
                    .set_geocode(cache_key, value.to_string())
                    .await;
                return Ok(Json(value));
            }
            Err(e) => {
                tracing::warn!("nominatim upstream {base} failed: {e}");
            }
        }
    }

    Err((StatusCode::BAD_GATEWAY, "geocoding service unavailable".into()))
}

pub async fn reverse(
    State(state): State<SharedState>,
    Query(params): Query<ReverseParams>,
) -> Result<Json<Value>, (StatusCode, String)> {
    if !params.lat.is_finite() || !params.lon.is_finite() {
        return Err((StatusCode::BAD_REQUEST, "invalid coordinates".into()));
    }

    let cache_key = format!("rev:{:.5},{:.5}", params.lat, params.lon);

    if let Some(hit) = state.cache.get_geocode(&cache_key).await {
        return serde_json::from_str(&hit)
            .map(Json)
            .map_err(|_| (StatusCode::INTERNAL_SERVER_ERROR, "cache deserialization error".into()));
    }

    for base in &state.config.nominatim_url {
        match forward_reverse(&state.http, base, params.lat, params.lon).await {
            Ok(value) => {
                state
                    .cache
                    .set_geocode(cache_key, value.to_string())
                    .await;
                return Ok(Json(value));
            }
            Err(e) => {
                tracing::warn!("nominatim upstream {base} failed: {e}");
            }
        }
    }

    Err((StatusCode::BAD_GATEWAY, "reverse geocoding service unavailable".into()))
}

async fn forward_geocode(
    client: &reqwest::Client,
    base_url: &str,
    query: &str,
    limit: u32,
) -> Result<Value, String> {
    let res = client
        .get(format!("{base_url}/search"))
        .query(&[
            ("q", query.to_string()),
            ("format", "json".into()),
            ("limit", limit.to_string()),
        ])
        .header("User-Agent", "navios-server/0.1")
        .send()
        .await
        .map_err(|e| format!("network: {e}"))?;

    if !res.status().is_success() {
        let status = res.status();
        let text = res.text().await.unwrap_or_default();
        tracing::debug!("nominatim {status}: {text}");
        return Err(format!("upstream returned {status}"));
    }

    res.json()
        .await
        .map_err(|e| format!("parse: {e}"))
}

async fn forward_reverse(
    client: &reqwest::Client,
    base_url: &str,
    lat: f64,
    lon: f64,
) -> Result<Value, String> {
    let res = client
        .get(format!("{base_url}/reverse"))
        .query(&[
            ("lat", lat.to_string()),
            ("lon", lon.to_string()),
            ("format", "json".into()),
        ])
        .header("User-Agent", "navios-server/0.1")
        .send()
        .await
        .map_err(|e| format!("network: {e}"))?;

    if !res.status().is_success() {
        let status = res.status();
        let text = res.text().await.unwrap_or_default();
        tracing::debug!("nominatim reverse {status}: {text}");
        return Err(format!("upstream returned {status}"));
    }

    res.json()
        .await
        .map_err(|e| format!("parse: {e}"))
}
