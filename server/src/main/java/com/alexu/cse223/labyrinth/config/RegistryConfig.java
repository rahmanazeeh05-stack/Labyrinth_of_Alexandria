package com.alexu.cse223.labyrinth.config;

import com.alexu.cse223.labyrinth.facade.GameRegistry;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Exposes the GoF singleton registry to Spring so it can be injected. */
@Configuration
public class RegistryConfig {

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
}
