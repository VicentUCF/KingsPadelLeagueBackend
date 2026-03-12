import type { FastifyInstance } from "fastify";
import { env } from "../config/env";

export async function registerSwagger(fastify: FastifyInstance): Promise<void> {
  const { default: swagger } = await import("@fastify/swagger");
  const { default: swaggerUi } = await import("@fastify/swagger-ui");

  await fastify.register(swagger, {
    openapi: {
      openapi: "3.0.3",
      info: {
        title: "Fantasy Padel League API",
        description: `
## Kings League-style padel league backend

### Authentication
All protected endpoints require a **Supabase JWT** in the \`Authorization\` header:
\`\`\`
Authorization: Bearer <supabase-jwt>
\`\`\`

### Error format
All errors follow the shape:
\`\`\`json
{ "error": { "code": "ERROR_CODE", "message": "...", "details": {} } }
\`\`\`
        `.trim(),
        version: "1.0.0",
      },
      servers: [
        {
          url: `http://localhost:${env.PORT}`,
          description: "Local",
        },
      ],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: "http",
            scheme: "bearer",
            bearerFormat: "JWT",
            description: "Supabase JWT token",
          },
        },
      },
      tags: [
        { name: "health", description: "Health check" },
        { name: "users", description: "User management" },
        { name: "seasons", description: "Season lifecycle" },
        { name: "teams", description: "Team management" },
        { name: "players", description: "Player profiles" },
        { name: "matchdays", description: "Matchday scheduling" },
        { name: "fixtures", description: "Fixture management" },
        { name: "roster", description: "Roster changes & guest players" },
        { name: "lineups", description: "Team lineups" },
        { name: "results", description: "Match results & standings" },
        { name: "mvp", description: "MVP elections & voting" },
      ],
    },
  });

  await fastify.register(swaggerUi, {
    routePrefix: "/docs",
    uiConfig: {
      docExpansion: "list",
      deepLinking: true,
      persistAuthorization: true,
    },
    staticCSP: true,
  });
}
