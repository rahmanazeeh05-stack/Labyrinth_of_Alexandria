package labyrinth.config;

import labyrinth.domain.strategy.LevelStrategyFactory;
import labyrinth.facade.GameRegistry;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Exposes the GoF singleton registry and the registered levels to Spring so they can be injected. */
@Configuration
public class RegistryConfig {

    /** Creates the configuration. */
    public RegistryConfig() {
    }

    /**
     * Hands Spring the registry instance the class itself controls. Spring
     * does not create it, so uniqueness never depends on bean scope.
     *
     * @return the single GameRegistry
     */
    @Bean
    public GameRegistry gameRegistry() {
        return GameRegistry.getInstance();
    }

    /**
     * The difficulty levels the game offers. Adding a level means registering
     * one more strategy here; no other class changes.
     *
     * @return the factory holding EASY, MEDIUM and HARD
     */
    @Bean
    public LevelStrategyFactory levelStrategyFactory() {
        return LevelStrategyFactory.withDefaultLevels();
    }
}
