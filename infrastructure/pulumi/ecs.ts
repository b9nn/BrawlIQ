import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";
import { ecsSecurityGroup, publicSubnet1, publicSubnet2 } from "./vpc";

export const cluster = new aws.ecs.Cluster("brawliq-cluster", {
  name: "brawliq",
  setting: [{ name: "containerInsights", value: "enabled" }],
  tags: { Project: "BrawlIQ" },
});

const executionRole = new aws.iam.Role("brawliq-ecs-execution", {
  assumeRolePolicy: JSON.stringify({
    Version: "2012-10-17",
    Statement: [
      {
        Action: "sts:AssumeRole",
        Principal: { Service: "ecs-tasks.amazonaws.com" },
        Effect: "Allow",
      },
    ],
  }),
  tags: { Project: "BrawlIQ" },
});

new aws.iam.RolePolicyAttachment("ecs-execution-policy", {
  role: executionRole.name,
  policyArn: "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy",
});

const taskRole = new aws.iam.Role("brawliq-ecs-task", {
  assumeRolePolicy: JSON.stringify({
    Version: "2012-10-17",
    Statement: [
      {
        Action: "sts:AssumeRole",
        Principal: { Service: "ecs-tasks.amazonaws.com" },
        Effect: "Allow",
      },
    ],
  }),
  tags: { Project: "BrawlIQ" },
});

new aws.iam.RolePolicy("ecs-task-s3", {
  role: taskRole.name,
  policy: JSON.stringify({
    Version: "2012-10-17",
    Statement: [
      {
        Effect: "Allow",
        Action: ["s3:GetObject", "s3:PutObject", "s3:ListBucket"],
        Resource: ["arn:aws:s3:::brawliq-*", "arn:aws:s3:::brawliq-*/*"],
      },
    ],
  }),
});

const logGroup = new aws.cloudwatch.LogGroup("brawliq-logs", {
  name: "/ecs/brawliq",
  retentionInDays: 30,
  tags: { Project: "BrawlIQ" },
});

// API Service Task Definition
export const apiTaskDef = new aws.ecs.TaskDefinition("brawliq-api-task", {
  family: "brawliq-api",
  networkMode: "awsvpc",
  requiresCompatibilities: ["FARGATE"],
  cpu: "512",
  memory: "1024",
  executionRoleArn: executionRole.arn,
  taskRoleArn: taskRole.arn,
  containerDefinitions: pulumi.output(logGroup.name).apply((logGroupName) =>
    JSON.stringify([
      {
        name: "api",
        image: "brawliq-api:latest",
        essential: true,
        portMappings: [{ containerPort: 3001, protocol: "tcp" }],
        logConfiguration: {
          logDriver: "awslogs",
          options: {
            "awslogs-group": logGroupName,
            "awslogs-region": "us-east-1",
            "awslogs-stream-prefix": "api",
          },
        },
      },
    ])
  ),
  tags: { Project: "BrawlIQ" },
});

// ML Service Task Definition
export const mlTaskDef = new aws.ecs.TaskDefinition("brawliq-ml-task", {
  family: "brawliq-ml",
  networkMode: "awsvpc",
  requiresCompatibilities: ["FARGATE"],
  cpu: "1024",
  memory: "2048",
  executionRoleArn: executionRole.arn,
  taskRoleArn: taskRole.arn,
  containerDefinitions: pulumi.output(logGroup.name).apply((logGroupName) =>
    JSON.stringify([
      {
        name: "ml-service",
        image: "brawliq-ml:latest",
        essential: true,
        portMappings: [{ containerPort: 8000, protocol: "tcp" }],
        logConfiguration: {
          logDriver: "awslogs",
          options: {
            "awslogs-group": logGroupName,
            "awslogs-region": "us-east-1",
            "awslogs-stream-prefix": "ml",
          },
        },
      },
    ])
  ),
  tags: { Project: "BrawlIQ" },
});

// Pipeline Worker Task Definition
export const pipelineTaskDef = new aws.ecs.TaskDefinition("brawliq-pipeline-task", {
  family: "brawliq-pipeline",
  networkMode: "awsvpc",
  requiresCompatibilities: ["FARGATE"],
  cpu: "512",
  memory: "1024",
  executionRoleArn: executionRole.arn,
  taskRoleArn: taskRole.arn,
  containerDefinitions: pulumi.output(logGroup.name).apply((logGroupName) =>
    JSON.stringify([
      {
        name: "pipeline",
        image: "brawliq-pipeline:latest",
        essential: true,
        logConfiguration: {
          logDriver: "awslogs",
          options: {
            "awslogs-group": logGroupName,
            "awslogs-region": "us-east-1",
            "awslogs-stream-prefix": "pipeline",
          },
        },
      },
    ])
  ),
  tags: { Project: "BrawlIQ" },
});

// API ECS Service
export const apiService = new aws.ecs.Service("brawliq-api-service", {
  cluster: cluster.arn,
  taskDefinition: apiTaskDef.arn,
  desiredCount: 1,
  launchType: "FARGATE",
  networkConfiguration: {
    subnets: [publicSubnet1.id, publicSubnet2.id],
    securityGroups: [ecsSecurityGroup.id],
    assignPublicIp: true,
  },
  tags: { Project: "BrawlIQ" },
});
