
const {
  DynamoDBClient
} = require("@aws-sdk/client-dynamodb");

const {
  DynamoDBDocumentClient,
  PutCommand,
  ScanCommand,
  GetCommand,
  UpdateCommand,
  TransactWriteCommand
} = require("@aws-sdk/lib-dynamodb");

const { randomUUID } = require("crypto");

const client = new DynamoDBClient({
  region: process.env.AWS_REGION || "ap-south-1"
});

const db = DynamoDBDocumentClient.from(client);

const TABLES = {
  donations: process.env.DONATIONS_TABLE,
  requests: process.env.REQUESTS_TABLE,
  deliveries: process.env.DELIVERIES_TABLE
};

const headers = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "GET,POST,PATCH,OPTIONS"
};

const reply = (statusCode, data) => ({
  statusCode,
  headers,
  body: JSON.stringify(data)
});

const bodyOf = (event) => {
  try {
    return JSON.parse(event.body || "{}");
  } catch {
    throw new Error("Invalid JSON body");
  }
};

async function scan(table) {
  let items = [];
  let cursor;

  do {
    const result = await db.send(new ScanCommand({
      TableName: table,
      ExclusiveStartKey: cursor
    }));

    items.push(...(result.Items || []));
    cursor = result.LastEvaluatedKey;
  } while (cursor);

  return items;
}

async function addDonation(body) {
  const { itemType, quantity, collectionPoint } = body;

  if (
    !itemType ||
    !collectionPoint ||
    !Number.isInteger(quantity) ||
    quantity <= 0
  ) {
    return reply(400, { error: "Invalid donation details" });
  }

  const donation = {
    donationId: randomUUID(),
    itemType: itemType.trim().toLowerCase(),
    quantity,
    availableQuantity: quantity,
    collectionPoint: collectionPoint.trim(),
    status: "AVAILABLE",
    createdAt: new Date().toISOString()
  };

  await db.send(new PutCommand({
    TableName: TABLES.donations,
    Item: donation
  }));

  return reply(201, { message: "Donation created", donation });
}

async function addRequest(body) {
  const {
    shelterName,
    itemType,
    quantity,
    priority = "NORMAL"
  } = body;

  if (
    !shelterName ||
    !itemType ||
    !Number.isInteger(quantity) ||
    quantity <= 0 ||
    !["LOW", "NORMAL", "HIGH", "URGENT"].includes(priority)
  ) {
    return reply(400, { error: "Invalid shelter request" });
  }

  const request = {
    requestId: randomUUID(),
    shelterName: shelterName.trim(),
    itemType: itemType.trim().toLowerCase(),
    requestedQuantity: quantity,
    remainingQuantity: quantity,
    priority,
    status: "OPEN",
    createdAt: new Date().toISOString()
  };

  await db.send(new PutCommand({
    TableName: TABLES.requests,
    Item: request
  }));

  return reply(201, { message: "Request created", request });
}

async function getMatches() {
  const [donations, requests] = await Promise.all([
    scan(TABLES.donations),
    scan(TABLES.requests)
  ]);

  const rank = {
    URGENT: 4,
    HIGH: 3,
    NORMAL: 2,
    LOW: 1
  };

  const available = donations.filter(
    d => d.availableQuantity > 0
  );

  const pending = requests
    .filter(r => r.remainingQuantity > 0)
    .sort((a, b) => rank[b.priority] - rank[a.priority]);

  const matches = [];

  for (const request of pending) {
    for (const donation of available) {
      if (
        request.itemType === donation.itemType &&
        donation.availableQuantity > 0
      ) {
        matches.push({
          requestId: request.requestId,
          donationId: donation.donationId,
          shelterName: request.shelterName,
          collectionPoint: donation.collectionPoint,
          itemType: request.itemType,
          suggestedQuantity: Math.min(
            request.remainingQuantity,
            donation.availableQuantity
          ),
          priority: request.priority
        });
      }
    }
  }

  return reply(200, { count: matches.length, matches });
}

async function createDelivery(body) {
  const { donationId, requestId, quantity } = body;

  if (
    !donationId ||
    !requestId ||
    !Number.isInteger(quantity) ||
    quantity <= 0
  ) {
    return reply(400, { error: "Invalid allocation details" });
  }

  const [d, r] = await Promise.all([
    db.send(new GetCommand({
      TableName: TABLES.donations,
      Key: { donationId }
    })),
    db.send(new GetCommand({
      TableName: TABLES.requests,
      Key: { requestId }
    }))
  ]);

  const donation = d.Item;
  const request = r.Item;

  if (!donation || !request) {
    return reply(404, { error: "Donation or request not found" });
  }

  if (donation.itemType !== request.itemType) {
    return reply(400, { error: "Item types do not match" });
  }

  const delivery = {
    deliveryId: randomUUID(),
    donationId,
    requestId,
    shelterName: request.shelterName,
    collectionPoint: donation.collectionPoint,
    itemType: donation.itemType,
    quantity,
    status: "PENDING",
    volunteerId: null,
    createdAt: new Date().toISOString()
  };

  try {
    await db.send(new TransactWriteCommand({
      TransactItems: [
        {
          Update: {
            TableName: TABLES.donations,
            Key: { donationId },
            UpdateExpression:
              "SET availableQuantity = availableQuantity - :q",
            ConditionExpression: "availableQuantity >= :q",
            ExpressionAttributeValues: { ":q": quantity }
          }
        },
        {
          Update: {
            TableName: TABLES.requests,
            Key: { requestId },
            UpdateExpression:
              "SET remainingQuantity = remainingQuantity - :q",
            ConditionExpression: "remainingQuantity >= :q",
            ExpressionAttributeValues: { ":q": quantity }
          }
        },
        {
          Put: {
            TableName: TABLES.deliveries,
            Item: delivery,
            ConditionExpression:
              "attribute_not_exists(deliveryId)"
          }
        }
      ]
    }));

    return reply(201, {
      message: "Allocation successful",
      delivery
    });

  } catch (error) {
    if (error.name === "TransactionCanceledException") {
      return reply(409, {
        error: "Insufficient stock or request quantity"
      });
    }
    throw error;
  }
}

async function claimDelivery(deliveryId, body) {
  if (!body.volunteerId) {
    return reply(400, { error: "Volunteer ID required" });
  }

  try {
    const result = await db.send(new UpdateCommand({
      TableName: TABLES.deliveries,
      Key: { deliveryId },
      UpdateExpression:
        "SET #s = :claimed, volunteerId = :v, claimedAt = :t",
      ConditionExpression: "#s = :pending",
      ExpressionAttributeNames: { "#s": "status" },
      ExpressionAttributeValues: {
        ":claimed": "CLAIMED",
        ":pending": "PENDING",
        ":v": body.volunteerId,
        ":t": new Date().toISOString()
      },
      ReturnValues: "ALL_NEW"
    }));

    return reply(200, {
      message: "Delivery claimed",
      delivery: result.Attributes
    });

  } catch (error) {
    if (error.name === "ConditionalCheckFailedException") {
      return reply(409, {
        error: "Delivery already claimed or unavailable"
      });
    }
    throw error;
  }
}

async function completeDelivery(deliveryId, body) {
  if (!body.volunteerId) {
    return reply(400, { error: "Volunteer ID required" });
  }

  try {
    const result = await db.send(new UpdateCommand({
      TableName: TABLES.deliveries,
      Key: { deliveryId },
      UpdateExpression:
        "SET #s = :done, completedAt = :t",
      ConditionExpression:
        "#s = :claimed AND volunteerId = :v",
      ExpressionAttributeNames: { "#s": "status" },
      ExpressionAttributeValues: {
        ":done": "COMPLETED",
        ":claimed": "CLAIMED",
        ":v": body.volunteerId,
        ":t": new Date().toISOString()
      },
      ReturnValues: "ALL_NEW"
    }));

    return reply(200, {
      message: "Delivery completed",
      delivery: result.Attributes
    });

  } catch (error) {
    if (error.name === "ConditionalCheckFailedException") {
      return reply(409, {
        error: "Delivery cannot be completed by this volunteer"
      });
    }
    throw error;
  }
}

async function getMetrics() {
  const [donations, requests, deliveries] = await Promise.all([
    scan(TABLES.donations),
    scan(TABLES.requests),
    scan(TABLES.deliveries)
  ]);

  return reply(200, {
    totalDonated: donations.reduce((s, d) => s + d.quantity, 0),
    availableStock: donations.reduce(
      (s, d) => s + d.availableQuantity, 0
    ),
    requested: requests.reduce(
      (s, r) => s + r.requestedQuantity, 0
    ),
    delivered: deliveries
      .filter(d => d.status === "COMPLETED")
      .reduce((s, d) => s + d.quantity, 0),
    pendingRequests: requests.filter(
      r => r.remainingQuantity > 0
    ).length,
    totalShelters: new Set(requests.map(r => r.shelterName)).size,
    activeDeliveries: deliveries.filter(
      d => d.status === "CLAIMED"
    ).length,
    completedDeliveries: deliveries.filter(
      d => d.status === "COMPLETED"
    ).length
  });
}

exports.handler = async (event) => {
  try {
    const method = event.requestContext?.http?.method || "GET";
    const rawPath = event.rawPath || "/";
const stage = event.requestContext?.stage;
const path = stage && rawPath.startsWith(`/${stage}/`)
  ? rawPath.slice(stage.length + 1)
  : rawPath === `/${stage}` ? "/" : rawPath;

    if (method === "OPTIONS") {
      return reply(200, { message: "OK" });
    }

    if (method === "GET" && path === "/") {
      return reply(200, {
        application: "WinterRelief API",
        version: "1.0.0",
        status: "running"
      });
    }

    if (method === "POST" && path === "/donations") {
      return await addDonation(bodyOf(event));
    }

    if (method === "GET" && path === "/donations") {
      return reply(200, { donations: await scan(TABLES.donations) });
    }

    if (method === "POST" && path === "/shelter-requests") {
      return await addRequest(bodyOf(event));
    }

    if (method === "GET" && path === "/shelter-requests") {
      return reply(200, { requests: await scan(TABLES.requests) });
    }

    if (method === "GET" && path === "/matches") {
      return await getMatches();
    }

    if (method === "POST" && path === "/deliveries") {
      return await createDelivery(bodyOf(event));
    }

    if (method === "GET" && path === "/deliveries") {
      return reply(200, { deliveries: await scan(TABLES.deliveries) });
    }

    const claim = path.match(/^\/deliveries\/([^/]+)\/claim$/);
    if (method === "POST" && claim) {
      return await claimDelivery(claim[1], bodyOf(event));
    }

    const complete = path.match(/^\/deliveries\/([^/]+)\/complete$/);
    if (method === "PATCH" && complete) {
      return await completeDelivery(complete[1], bodyOf(event));
    }

    if (method === "GET" && path === "/dashboard/metrics") {
      return await getMetrics();
    }

    return reply(404, { error: "Route not found", path });

  } catch (error) {
    console.error("WinterRelief error:", error);

    return reply(
      error.message === "Invalid JSON body" ? 400 : 500,
      { error: error.message === "Invalid JSON body"
          ? error.message
          : "Internal server error" }
    );
  }
};
