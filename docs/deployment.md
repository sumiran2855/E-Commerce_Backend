# Deployment Guide

Each microservice in `apps/*` includes a multi-stage `Dockerfile` (`node:22-alpine`, pnpm frozen-lockfile build).
- Build and push each service image independently to AWS ECR.
- Deploy to ECS Fargate behind the Application Load Balancer (only `api-gateway` is publicly exposed).
