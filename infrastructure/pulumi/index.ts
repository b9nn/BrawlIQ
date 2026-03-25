import * as pulumi from "@pulumi/pulumi";
import { vpc } from "./vpc";
import { database, databaseEndpoint } from "./rds";
import { redisCluster, redisEndpoint } from "./redis";
import { modelsBucket, dataBucket, assetsBucket } from "./s3";
import { cluster, apiService } from "./ecs";

// Export stack outputs
export const vpcId = vpc.id;
export const dbEndpoint = databaseEndpoint;
export const cacheEndpoint = redisEndpoint;
export const modelsBucketName = modelsBucket.bucket;
export const dataBucketName = dataBucket.bucket;
export const assetsBucketName = assetsBucket.bucket;
export const ecsClusterName = cluster.name;
