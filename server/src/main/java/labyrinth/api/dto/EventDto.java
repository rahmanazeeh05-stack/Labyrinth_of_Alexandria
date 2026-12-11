package labyrinth.api.dto;

/**
 * A domain event that happened during a turn, flattened for the client.
 *
 * @param type event name such as HeroMoved, LifeLost, GemSpawned, GemCollected,
 *             TeleportedThroughLoophole, EnemyMoved or GameEnded
 * @param turn turn number in which the event happened
 * @param cause for LifeLost only: WELL or ENEMY, otherwise null
 * @param enemyIndex for a LifeLost caused by an enemy only: the index of the
 *                   catching enemy in enemy order, otherwise null
 * @param status for GameEnded only: WON or LOST, otherwise null
 */
public record EventDto(String type, int turn, String cause, Integer enemyIndex, String status) {

    /**
     * Creates an event without a cause, enemy index or status.
     *
     * @param type event name
     * @param turn turn number in which the event happened
     */
    public EventDto(String type, int turn) {
        this(type, turn, null, null, null);
    }
}
