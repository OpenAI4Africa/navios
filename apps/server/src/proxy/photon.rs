use axum::{
    extract::{Query, State},
    http::StatusCode,
    Json,
};
use serde::Deserialize;
use serde_json::Value;

use crate::state::SharedState;

const MAX_QUERY_LENGTH: usize = 500;
const MAX_LIMIT: u32 = 20;

#[derive(Deserialize)]
pub struct AutocompleteParams {
    q: String,
    #[serde(default = "default_limit")]
    limit: u32,
}

fn default_limit() -> u32 {
    5
}

pub async fn autocomplete(
    State(state): State<SharedState>,
    Query(params): Query<AutocompleteParams>,
) -> Result<Json<Value>, (StatusCode, String)> {
    if params.q.len() > MAX_QUERY_LENGTH {
        return Err((StatusCode::BAD_REQUEST, "query too long".into()));
    }
    let limit = params.limit.min(MAX_LIMIT);

    let cache_key = format!("ac:{}:{}", params.q.to_lowercase().trim(), limit);

    if let Some(hit) = state.cache.get_autocomplete(&cache_key).await {
        return serde_json::from_str(&hit)
            .map(Json)
            .map_err(|_| (StatusCode::INTERNAL_SERVER_ERROR, "cache deserialization error".into()));
    }

    for base in &state.config.photon_url {
        match forward(&state.http, base, &params.q, limit).await {
            Ok(value) => {
                state
                    .cache
                    .set_autocomplete(cache_key, value.to_string())
                    .await;
                return Ok(Json(value));
            }
            Err(e) => {
                tracing::warn!("photon upstream {base} failed: {e}");
            }
        }
    }

    Err((StatusCode::BAD_GATEWAY, "autocomplete service unavailable".into()))
}

async fn forward(
    client: &reqwest::Client,
    base_url: &str,
    query: &str,
    limit: u32,
) -> Result<Value, String> {
    let res = client
        .get(format!("{base_url}/api"))
        .query(&[("q", query.to_string()), ("limit", limit.to_string())])
        .send()
        .await
        .map_err(|e| format!("network: {e}"))?;

    if !res.status().is_success() {
        let status = res.status();
        let text = res.text().await.unwrap_or_default();
        tracing::debug!("photon {status}: {text}");
        return Err(format!("upstream returned {status}"));
    }

    res.json().await.map_err(|e| format!("parse: {e}"))
}
