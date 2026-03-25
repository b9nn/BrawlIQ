import * as aws from "@pulumi/aws";
import { privateSubnet1, privateSubnet2, redisSecurityGroup } from "./vpc";

const redisSubnetGroup = new aws.elasticache.SubnetGroup("brawliq-redis-subnets", {
  subnetIds: [privateSubnet1.id, privateSubnet2.id],
  tags: { Name: "brawliq-redis-subnets" },
});

export const redisCluster = new aws.elasticache.Cluster("brawliq-redis", {
  engine: "redis",
  engineVersion: "7.1",
  nodeType: "cache.r6g.large",
  numCacheNodes: 1,
  parameterGroupName: "default.redis7",
  port: 6379,
  subnetGroupName: redisSubnetGroup.name,
  securityGroupIds: [redisSecurityGroup.id],
  snapshotRetentionLimit: 3,
  maintenanceWindow: "sun:05:00-sun:06:00",
  tags: { Name: "brawliq-redis", Project: "BrawlIQ" },
});

export const redisEndpoint = redisCluster.cacheNodes.apply(
  (nodes) => nodes[0]?.address ?? ""
);
export const redisPort = redisCluster.port;
