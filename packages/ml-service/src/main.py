"""BrawlIQ ML Service — FastAPI application serving ML predictions."""

from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI(title="BrawlIQ ML Service", version="0.1.0")


# === Request/Response Models ===


class DraftRequest(BaseModel):
    map_name: str
    mode: str
    rank_tier: str | None = None
    allied_brawlers: list[int] = []
    enemy_brawlers: list[int] = []
    player_tag: str | None = None


class DraftRecommendation(BaseModel):
    brawler_id: int
    brawler_name: str
    win_probability: float
    confidence: float
    reasons: list[str]


class DraftResponse(BaseModel):
    recommendations: list[DraftRecommendation]


class LoadoutRequest(BaseModel):
    brawler_id: int
    map_name: str
    mode: str
    allied_brawlers: list[int] = []
    enemy_brawlers: list[int] = []


class LoadoutRecommendation(BaseModel):
    star_power_id: int
    gadget_id: int
    gear_1_id: int
    gear_2_id: int
    win_rate: float
    reason: str


class LoadoutResponse(BaseModel):
    recommendations: list[LoadoutRecommendation]


class EnemyRequest(BaseModel):
    map_name: str
    mode: str
    rank_tier: str | None = None
    enemy_brawlers: list[int] = []
    enemy_tag: str | None = None


class EnemyPrediction(BaseModel):
    brawler_id: int
    brawler_name: str
    probability: float


class EnemyResponse(BaseModel):
    predictions: list[EnemyPrediction]
    confidence: float


class MatchAnalysisRequest(BaseModel):
    match_id: str
    player_tag: str


class MatchInsight(BaseModel):
    type: str
    severity: str
    message: str
    win_rate_delta: float | None = None


class MatchAnalysisResponse(BaseModel):
    insights: list[MatchInsight]


# === Routes ===


@app.get("/health")
async def health():
    return {"status": "ok", "service": "ml-service", "version": "0.1.0"}


@app.post("/predict/draft", response_model=DraftResponse)
async def predict_draft(request: DraftRequest):
    # TODO: Load model and run inference (M5)
    return DraftResponse(
        recommendations=[
            DraftRecommendation(
                brawler_id=16000000,
                brawler_name="Shelly",
                win_probability=0.52,
                confidence=0.1,
                reasons=["Stub recommendation — model not yet trained"],
            )
        ]
    )


@app.post("/predict/loadout", response_model=LoadoutResponse)
async def predict_loadout(request: LoadoutRequest):
    # TODO: Load model and run inference (M5)
    return LoadoutResponse(recommendations=[])


@app.post("/predict/enemy", response_model=EnemyResponse)
async def predict_enemy(request: EnemyRequest):
    # TODO: Load model and run inference (M7)
    return EnemyResponse(predictions=[], confidence=0.0)


@app.post("/analyze/match", response_model=MatchAnalysisResponse)
async def analyze_match(request: MatchAnalysisRequest):
    # TODO: Implement analysis engine (M9)
    return MatchAnalysisResponse(insights=[])
