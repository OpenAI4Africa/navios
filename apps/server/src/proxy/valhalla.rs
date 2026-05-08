use axum::{extract::State, http::StatusCode, Json};
use serde_json::Value;

use crate::state::SharedState;

const MAX_BODY_SIZE: usize = 8192;

pub async fn route(
    State(state): State<SharedState>,
    Json(body): Json<Value>,
) -> Result<Json<Value>, (StatusCode, String)> {
    let cache_key = body.to_string();
    if cache_key.len() > MAX_BODY_SIZE {
        return Err((StatusCode::PAYLOAD_TOO_LARGE, "request body too large".into()));
    }

    if let Some(hit) = state.cache.get_route(&cache_key).await {
        return serde_json::from_str(&hit)
            .map(Json)
            .map_err(|_| (StatusCode::INTERNAL_SERVER_ERROR, "cache deserialization error".into()));
    }

    let mut succeeded = false;

    for base in &state.config.valhalla_url {
        match forward(&state.http, base, &body).await {
            Ok(value) => {
                state
                    .cache
                    .set_route(cache_key, value.to_string())
                    .await;
                return Ok(Json(value));
            }
            Err(status) => {
                tracing::warn!("valhalla upstream {base} failed: {status}");
                succeeded = false;
            }
        }
    }

    if !succeeded {
        Err((StatusCode::BAD_GATEWAY, "routing service unavailable".into()))
    } else {
        Err((StatusCode::BAD_GATEWAY, "routing service unavailable".into()))
    }
}

async fn forward(
    client: &reqwest::Client,
    base_url: &str,
    body: &Value,
) -> Result<Value, String> {
    let res = client
        .post(format!("{base_url}/route"))
        .json(body)
        .send()
        .await
        .map_err(|e| format!("network: {e}"))?;

    if !res.status().is_success() {
        let status = res.status();
        let text = res.text().await.unwrap_or_default();
        tracing::debug!("valhalla {status}: {text}");
        return Err(format!("upstream returned {status}"));
    }

    res.json().await.map_err(|e| format!("parse: {e}"))
}
