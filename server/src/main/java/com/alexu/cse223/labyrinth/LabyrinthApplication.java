package com.alexu.cse223.labyrinth;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/** Entry point of the Spring Boot server. */
@SpringBootApplication
public class LabyrinthApplication {

    /**
     * Starts the embedded web server.
     *
     * @param args command-line arguments forwarded to Spring Boot
     */
    public static void main(String[] args) {
        SpringApplication.run(LabyrinthApplication.class, args);
    }
}
