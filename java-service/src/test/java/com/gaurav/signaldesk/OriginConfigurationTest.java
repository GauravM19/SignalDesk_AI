package com.gaurav.signaldesk;

import org.junit.jupiter.api.Test;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class OriginConfigurationTest {
  @Test void canonicalisesOriginsAndRemovesDuplicates() {
    assertEquals(List.of("https://example.org","http://localhost:3001"), WebConfig.parseOrigins(" https://EXAMPLE.org:443/,https://example.org,http://localhost:3001 "));
  }
  @Test void refusesWildcardCredentialsAndNonOriginConfiguration() {
    for(var input:List.of("", "*", "null", "ftp://example.org", "https://user:pass@example.org", "https://example.org/path", "https://example.org?secret=1", "https://example.org#fragment")) {
      assertThrows(IllegalArgumentException.class,()->WebConfig.parseOrigins(input));
    }
  }
}
