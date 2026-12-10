package com.gaurav.signaldesk;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import java.net.URI;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Configuration
public class WebConfig implements WebMvcConfigurer {
  private final String[] origins;

  public WebConfig(@Value("${app.allowed-origins:http://localhost:3000}") String configured) {
    origins = parseOrigins(configured).toArray(String[]::new);
  }

  static List<String> parseOrigins(String configured) {
    try {
      var entries = configured.split(",", -1);
      if (entries.length > 20) throw new IllegalArgumentException();
      Set<String> result = new LinkedHashSet<>();
      for (var entry : entries) {
        var uri = URI.create(entry.trim());
        var scheme = uri.getScheme();
        if (scheme == null || !(scheme.equalsIgnoreCase("http") || scheme.equalsIgnoreCase("https"))
            || uri.getHost() == null || uri.getUserInfo() != null
            || (uri.getRawPath() != null && !uri.getRawPath().isEmpty() && !uri.getRawPath().equals("/"))
            || uri.getRawQuery() != null || uri.getRawFragment() != null
            || uri.getPort() < -1 || uri.getPort() > 65535) throw new IllegalArgumentException();
        int port = uri.getPort();
        if ((scheme.equalsIgnoreCase("https") && port == 443) || (scheme.equalsIgnoreCase("http") && port == 80)) port = -1;
        result.add(new URI(scheme.toLowerCase(Locale.ROOT), null, uri.getHost().toLowerCase(Locale.ROOT), port, null, null, null).toASCIIString());
      }
      return List.copyOf(result);
    } catch (Exception invalid) {
      throw new IllegalArgumentException("ALLOWED_ORIGINS must contain 1–20 HTTP(S) origins without credentials, query strings or paths.");
    }
  }

  @Override public void addCorsMappings(CorsRegistry registry) {
    registry.addMapping("/api/**").allowedOrigins(origins).allowedMethods("GET","POST","PUT","PATCH","DELETE","OPTIONS");
  }
}

