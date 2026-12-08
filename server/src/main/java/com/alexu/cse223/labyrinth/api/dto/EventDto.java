package com.alexu.cse223.labyrinth.api.dto;

/**
 * A domain event that happened during a turn, flattened for the client.
 *
 * @param type event name such as HeroMoved, LifeLost, GemSpawned, GemCollected,
 *             TeleportedThroughLoophole, EnemyMoved or GameEnded
 * @param turn turn number in which the event happened
 */
public record EventDto(String type, int turn) {
}
