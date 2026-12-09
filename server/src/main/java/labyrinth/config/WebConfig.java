package labyrinth.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** Web configuration. Allows the Angular dev server to call the API from another origin. */
@Configuration
public class WebConfig implements WebMvcConfigurer {

    /** Creates the configuration. */
    public WebConfig() {
    }

    /**
     * Permits the Angular dev server on localhost:4200 to call every /api endpoint.
     *
     * @param registry the CORS registry to configure
     */
    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins("http://localhost:4200")
                .allowedMethods("GET", "POST", "DELETE", "OPTIONS");
    }
}
