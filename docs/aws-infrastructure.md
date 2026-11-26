# AWS Infrastructure

Defined in `infrastructure/terraform/main.tf` with environment-specific `.tfvars` (`dev`, `staging`, `prod`):
- AWS ECS Fargate cluster with Container Insights
- Private S3 bucket (`block_public_acls = true`) for media & seller documents
- SNS topic (`domain-events`) + SQS queue with Dead-Letter Queue (`maxReceiveCount = 3`)
- Managed MongoDB Atlas on AWS (private VPC peering) & ElastiCache for Redis
