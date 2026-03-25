"""Draft Recommender Model — Factored Interaction Network.

Architecture:
- Brawler embeddings (64d) shared across all models
- Map embedding (32d)
- Rank tier embedding (8d)
- Separate synergy, counter, and map-fit scoring modules
- Fusion MLP produces win probability per candidate brawler

The factored design enables explainability: each sub-score (synergy, counter,
map fit) is independently interpretable, letting us explain WHY a brawler
is recommended.
"""

import torch
import torch.nn as nn


class BrawlerEmbedding(nn.Module):
    """Shared brawler embedding layer used across all models."""

    def __init__(self, num_brawlers: int = 80, embedding_dim: int = 64):
        super().__init__()
        self.embedding = nn.Embedding(num_brawlers, embedding_dim, padding_idx=0)

    def forward(self, brawler_ids: torch.Tensor) -> torch.Tensor:
        return self.embedding(brawler_ids)


class MapEmbedding(nn.Module):
    def __init__(self, num_maps: int = 200, embedding_dim: int = 32):
        super().__init__()
        self.embedding = nn.Embedding(num_maps, embedding_dim, padding_idx=0)

    def forward(self, map_ids: torch.Tensor) -> torch.Tensor:
        return self.embedding(map_ids)


class TeamEncoder(nn.Module):
    """Encodes a set of brawler embeddings into a team representation via attention pooling."""

    def __init__(self, embedding_dim: int = 64):
        super().__init__()
        self.attention = nn.Sequential(
            nn.Linear(embedding_dim, embedding_dim),
            nn.Tanh(),
            nn.Linear(embedding_dim, 1),
        )

    def forward(self, brawler_embeds: torch.Tensor, mask: torch.Tensor) -> torch.Tensor:
        attn_weights = self.attention(brawler_embeds).squeeze(-1)
        attn_weights = attn_weights.masked_fill(~mask.bool(), float("-inf"))
        attn_weights = torch.softmax(attn_weights, dim=-1)
        attn_weights = attn_weights.unsqueeze(-1)
        return (brawler_embeds * attn_weights).sum(dim=1)


class SynergyModule(nn.Module):
    """Scores how well a candidate brawler synergizes with allied team."""

    def __init__(self, embedding_dim: int = 64):
        super().__init__()
        self.mlp = nn.Sequential(
            nn.Linear(embedding_dim * 2, 128),
            nn.ReLU(),
            nn.Linear(128, 64),
            nn.ReLU(),
            nn.Linear(64, 1),
        )

    def forward(self, candidate_embed: torch.Tensor, team_embed: torch.Tensor) -> torch.Tensor:
        combined = torch.cat([candidate_embed, team_embed], dim=-1)
        return self.mlp(combined).squeeze(-1)


class CounterModule(nn.Module):
    """Scores how well a candidate brawler counters the enemy team."""

    def __init__(self, embedding_dim: int = 64):
        super().__init__()
        self.mlp = nn.Sequential(
            nn.Linear(embedding_dim * 2, 128),
            nn.ReLU(),
            nn.Linear(128, 64),
            nn.ReLU(),
            nn.Linear(64, 1),
        )

    def forward(self, candidate_embed: torch.Tensor, enemy_embed: torch.Tensor) -> torch.Tensor:
        combined = torch.cat([candidate_embed, enemy_embed], dim=-1)
        return self.mlp(combined).squeeze(-1)


class MapFitModule(nn.Module):
    """Scores how well a candidate brawler fits the map."""

    def __init__(self, brawler_dim: int = 64, map_dim: int = 32):
        super().__init__()
        self.mlp = nn.Sequential(
            nn.Linear(brawler_dim + map_dim, 64),
            nn.ReLU(),
            nn.Linear(64, 32),
            nn.ReLU(),
            nn.Linear(32, 1),
        )

    def forward(self, candidate_embed: torch.Tensor, map_embed: torch.Tensor) -> torch.Tensor:
        combined = torch.cat([candidate_embed, map_embed], dim=-1)
        return self.mlp(combined).squeeze(-1)


class FusionNetwork(nn.Module):
    """Fuses factored scores into final win probability."""

    def __init__(self, num_modes: int = 8, tier_dim: int = 8, meta_dim: int = 5):
        super().__init__()
        input_dim = 3 + num_modes + tier_dim + meta_dim
        self.tier_embedding = nn.Embedding(16, tier_dim, padding_idx=0)
        self.mlp = nn.Sequential(
            nn.Linear(input_dim, 64),
            nn.ReLU(),
            nn.Dropout(0.1),
            nn.Linear(64, 32),
            nn.ReLU(),
            nn.Linear(32, 1),
            nn.Sigmoid(),
        )

    def forward(
        self,
        synergy_score: torch.Tensor,
        counter_score: torch.Tensor,
        map_fit_score: torch.Tensor,
        mode_onehot: torch.Tensor,
        tier_ids: torch.Tensor,
        meta_features: torch.Tensor,
    ) -> torch.Tensor:
        tier_embed = self.tier_embedding(tier_ids)
        features = torch.cat(
            [
                synergy_score.unsqueeze(-1),
                counter_score.unsqueeze(-1),
                map_fit_score.unsqueeze(-1),
                mode_onehot,
                tier_embed,
                meta_features,
            ],
            dim=-1,
        )
        return self.mlp(features).squeeze(-1)


class DraftRecommender(nn.Module):
    """Full draft recommendation model using factored interaction network."""

    def __init__(
        self,
        num_brawlers: int = 80,
        num_maps: int = 200,
        brawler_dim: int = 64,
        map_dim: int = 32,
        num_modes: int = 8,
        tier_dim: int = 8,
        meta_dim: int = 5,
    ):
        super().__init__()
        self.num_brawlers = num_brawlers
        self.brawler_embedding = BrawlerEmbedding(num_brawlers, brawler_dim)
        self.map_embedding = MapEmbedding(num_maps, map_dim)
        self.team_encoder = TeamEncoder(brawler_dim)
        self.enemy_encoder = TeamEncoder(brawler_dim)
        self.synergy_module = SynergyModule(brawler_dim)
        self.counter_module = CounterModule(brawler_dim)
        self.map_fit_module = MapFitModule(brawler_dim, map_dim)
        self.fusion = FusionNetwork(num_modes, tier_dim, meta_dim)

    def forward(
        self,
        candidate_ids: torch.Tensor,
        ally_ids: torch.Tensor,
        ally_mask: torch.Tensor,
        enemy_ids: torch.Tensor,
        enemy_mask: torch.Tensor,
        map_ids: torch.Tensor,
        mode_onehot: torch.Tensor,
        tier_ids: torch.Tensor,
        meta_features: torch.Tensor,
    ) -> torch.Tensor:
        candidate_embed = self.brawler_embedding(candidate_ids)
        ally_embeds = self.brawler_embedding(ally_ids)
        enemy_embeds = self.brawler_embedding(enemy_ids)
        map_embed = self.map_embedding(map_ids)

        team_repr = self.team_encoder(ally_embeds, ally_mask)
        enemy_repr = self.enemy_encoder(enemy_embeds, enemy_mask)

        synergy = self.synergy_module(candidate_embed, team_repr)
        counter = self.counter_module(candidate_embed, enemy_repr)
        map_fit = self.map_fit_module(candidate_embed, map_embed)

        win_prob = self.fusion(synergy, counter, map_fit, mode_onehot, tier_ids, meta_features)
        return win_prob
