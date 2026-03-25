import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";
import { dbSecurityGroup, privateSubnet1, privateSubnet2 } from "./vpc";

const config = new pulumi.Config();

const dbSubnetGroup = new aws.rds.SubnetGroup("brawliq-db-subnets", {
  subnetIds: [privateSubnet1.id, privateSubnet2.id],
  tags: { Name: "brawliq-db-subnets" },
});

export const database = new aws.rds.Instance("brawliq-db", {
  engine: "postgres",
  engineVersion: "16.4",
  instanceClass: "db.r6g.large",
  allocatedStorage: 50,
  maxAllocatedStorage: 200,
  storageType: "gp3",
  dbName: "brawliq",
  username: "brawliq_admin",
  password: config.requireSecret("dbPassword"),
  dbSubnetGroupName: dbSubnetGroup.name,
  vpcSecurityGroupIds: [dbSecurityGroup.id],
  multiAz: false,
  publiclyAccessible: false,
  storageEncrypted: true,
  backupRetentionPeriod: 7,
  backupWindow: "03:00-04:00",
  maintenanceWindow: "sun:04:00-sun:05:00",
  deletionProtection: true,
  skipFinalSnapshot: false,
  finalSnapshotIdentifier: "brawliq-db-final",
  performanceInsightsEnabled: true,
  tags: { Name: "brawliq-db", Project: "BrawlIQ" },
});

export const databaseEndpoint = database.endpoint;
export const databasePort = database.port;
