import * as aws from "@pulumi/aws";

export const modelsBucket = new aws.s3.Bucket("brawliq-models", {
  bucket: "brawliq-models",
  acl: "private",
  versioning: { enabled: true },
  serverSideEncryptionConfiguration: {
    rule: {
      applyServerSideEncryptionByDefault: {
        sseAlgorithm: "AES256",
      },
    },
  },
  lifecycleRules: [
    {
      enabled: true,
      noncurrentVersionExpiration: { days: 30 },
      prefix: "",
    },
  ],
  tags: { Name: "brawliq-models", Project: "BrawlIQ" },
});

export const dataBucket = new aws.s3.Bucket("brawliq-data", {
  bucket: "brawliq-data",
  acl: "private",
  serverSideEncryptionConfiguration: {
    rule: {
      applyServerSideEncryptionByDefault: {
        sseAlgorithm: "AES256",
      },
    },
  },
  lifecycleRules: [
    {
      enabled: true,
      expiration: { days: 90 },
      prefix: "training/",
    },
  ],
  tags: { Name: "brawliq-data", Project: "BrawlIQ" },
});

export const assetsBucket = new aws.s3.Bucket("brawliq-assets", {
  bucket: "brawliq-assets",
  acl: "private",
  tags: { Name: "brawliq-assets", Project: "BrawlIQ" },
});

// Block public access on all buckets
[modelsBucket, dataBucket, assetsBucket].forEach((bucket, i) => {
  new aws.s3.BucketPublicAccessBlock(`block-public-${i}`, {
    bucket: bucket.id,
    blockPublicAcls: true,
    blockPublicPolicy: true,
    ignorePublicAcls: true,
    restrictPublicBuckets: true,
  });
});
