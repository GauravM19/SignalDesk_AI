package com.gaurav.signaldesk.briefing;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
@Component
public class BriefingPrivacyFilter extends OncePerRequestFilter {
  @Override protected void doFilterInternal(HttpServletRequest request,HttpServletResponse response,FilterChain chain)throws ServletException,IOException {
    if(request.getRequestURI().startsWith("/api/briefings"))response.setHeader("Cache-Control","no-store");
    chain.doFilter(request,response);
  }
}
