terraform {
  required_version = ">= 1.8.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.80"
    }
  }
}

provider "aws" {
  region = var.aws_region
}

variable "aws_region" {
  type    = string
  default = "ap-south-1"
}

variable "environment" {
  type    = string
  default = "dev"
}

resource "aws_ecs_cluster" "dmarket" {
  name = "dmarket-${var.environment}-cluster"
  setting {
    name  = "containerInsights"
    value = "enabled"
  }
}

resource "aws_s3_bucket" "media" {
  bucket = "dmarket-${var.environment}-media-private"
}

resource "aws_s3_bucket_public_access_block" "media" {
  bucket                  = aws_s3_bucket.media.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_sns_topic" "domain_events" {
  name = "dmarket-${var.environment}-domain-events"
}

resource "aws_sqs_queue" "notifications_dlq" {
  name = "dmarket-${var.environment}-notifications-dlq"
}

resource "aws_sqs_queue" "notifications" {
  name = "dmarket-${var.environment}-notifications"
  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.notifications_dlq.arn
    maxReceiveCount     = 3
  })
}
