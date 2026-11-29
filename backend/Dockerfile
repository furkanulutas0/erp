# Önceden derlenmiş jar ile çalışır: önce `mvn -DskipTests package`.
FROM --platform=linux/amd64 eclipse-temurin:21-jre

# Gömülü PostgreSQL root ile çalışmaz; uygulama ayrıcalıksız kullanıcıyla başlar.
RUN useradd --create-home --uid 10001 butik && mkdir -p /app/.data && chown -R butik:butik /app
WORKDIR /app
COPY --chown=butik:butik target/butik-backend-0.1.0-SNAPSHOT.jar app.jar
USER butik

ENV PORT=8080 \
    JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=60"
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
