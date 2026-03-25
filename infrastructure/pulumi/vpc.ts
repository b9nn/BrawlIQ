import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";

const config = new pulumi.Config();

export const vpc = new aws.ec2.Vpc("brawliq-vpc", {
  cidrBlock: "10.0.0.0/16",
  enableDnsHostnames: true,
  enableDnsSupport: true,
  tags: { Name: "brawliq-vpc", Project: "BrawlIQ" },
});

export const publicSubnet1 = new aws.ec2.Subnet("brawliq-public-1", {
  vpcId: vpc.id,
  cidrBlock: "10.0.1.0/24",
  availabilityZone: "us-east-1a",
  mapPublicIpOnLaunch: true,
  tags: { Name: "brawliq-public-1" },
});

export const publicSubnet2 = new aws.ec2.Subnet("brawliq-public-2", {
  vpcId: vpc.id,
  cidrBlock: "10.0.2.0/24",
  availabilityZone: "us-east-1b",
  mapPublicIpOnLaunch: true,
  tags: { Name: "brawliq-public-2" },
});

export const privateSubnet1 = new aws.ec2.Subnet("brawliq-private-1", {
  vpcId: vpc.id,
  cidrBlock: "10.0.10.0/24",
  availabilityZone: "us-east-1a",
  tags: { Name: "brawliq-private-1" },
});

export const privateSubnet2 = new aws.ec2.Subnet("brawliq-private-2", {
  vpcId: vpc.id,
  cidrBlock: "10.0.11.0/24",
  availabilityZone: "us-east-1b",
  tags: { Name: "brawliq-private-2" },
});

const igw = new aws.ec2.InternetGateway("brawliq-igw", {
  vpcId: vpc.id,
  tags: { Name: "brawliq-igw" },
});

const publicRouteTable = new aws.ec2.RouteTable("brawliq-public-rt", {
  vpcId: vpc.id,
  routes: [{ cidrBlock: "0.0.0.0/0", gatewayId: igw.id }],
  tags: { Name: "brawliq-public-rt" },
});

new aws.ec2.RouteTableAssociation("public-1-assoc", {
  subnetId: publicSubnet1.id,
  routeTableId: publicRouteTable.id,
});

new aws.ec2.RouteTableAssociation("public-2-assoc", {
  subnetId: publicSubnet2.id,
  routeTableId: publicRouteTable.id,
});

export const dbSecurityGroup = new aws.ec2.SecurityGroup("brawliq-db-sg", {
  vpcId: vpc.id,
  description: "Security group for BrawlIQ RDS",
  ingress: [
    {
      protocol: "tcp",
      fromPort: 5432,
      toPort: 5432,
      cidrBlocks: ["10.0.0.0/16"],
      description: "PostgreSQL from VPC",
    },
  ],
  egress: [
    { protocol: "-1", fromPort: 0, toPort: 0, cidrBlocks: ["0.0.0.0/0"] },
  ],
  tags: { Name: "brawliq-db-sg" },
});

export const redisSecurityGroup = new aws.ec2.SecurityGroup("brawliq-redis-sg", {
  vpcId: vpc.id,
  description: "Security group for BrawlIQ Redis",
  ingress: [
    {
      protocol: "tcp",
      fromPort: 6379,
      toPort: 6379,
      cidrBlocks: ["10.0.0.0/16"],
      description: "Redis from VPC",
    },
  ],
  egress: [
    { protocol: "-1", fromPort: 0, toPort: 0, cidrBlocks: ["0.0.0.0/0"] },
  ],
  tags: { Name: "brawliq-redis-sg" },
});

export const ecsSecurityGroup = new aws.ec2.SecurityGroup("brawliq-ecs-sg", {
  vpcId: vpc.id,
  description: "Security group for BrawlIQ ECS services",
  ingress: [
    {
      protocol: "tcp",
      fromPort: 3001,
      toPort: 3001,
      cidrBlocks: ["0.0.0.0/0"],
      description: "API",
    },
    {
      protocol: "tcp",
      fromPort: 8000,
      toPort: 8000,
      cidrBlocks: ["10.0.0.0/16"],
      description: "ML service (internal)",
    },
  ],
  egress: [
    { protocol: "-1", fromPort: 0, toPort: 0, cidrBlocks: ["0.0.0.0/0"] },
  ],
  tags: { Name: "brawliq-ecs-sg" },
});
