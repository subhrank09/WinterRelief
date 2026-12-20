
# ❄️ WinterRelief

### Connecting winter donations with communities that need warmth.

WinterRelief is an AWS-powered winter relief coordination platform that connects donors, shelters and volunteers. It helps manage winter supply donations, shelter requests, inventory matching and delivery coordination.

## Problem

During winter relief operations, donations and shelter requirements can be difficult to coordinate. Inventory visibility, duplicate volunteer claims and tracking deliveries can become major challenges.

## Solution

WinterRelief provides a centralized platform to:

- Register winter supply donations.
- Submit shelter supply requests.
- Match available donations with shelter needs.
- Allocate inventory to requests.
- Allow volunteers to claim delivery tasks.
- Track delivery completion and dashboard metrics.

## Features

- Donation inventory management
- Shelter request management
- Priority-based matching
- Inventory allocation
- Volunteer delivery workflow
- Dashboard and operational metrics

## Architecture

```text
React + Vite Frontend
        |
        v
Amazon S3 Static Website
        |
        v
Amazon API Gateway
        |
        v
AWS Lambda (Node.js)
        |
        v
Amazon DynamoDB
```

## AWS Services

| Service | Purpose |
|---|---|
| Amazon S3 | Frontend hosting |
| Amazon API Gateway | HTTP API |
| AWS Lambda | Serverless backend |
| Amazon DynamoDB | Persistent data storage |
| AWS SAM | Infrastructure deployment |

## Technology Stack

- React
- Vite
- Tailwind CSS
- Node.js
- AWS Lambda
- Amazon API Gateway
- Amazon DynamoDB
- AWS SAM

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/` | API health |
| POST | `/donations` | Create donation |
| GET | `/donations` | List donations |
| POST | `/shelter-requests` | Create shelter request |
| GET | `/shelter-requests` | List requests |
| GET | `/matches` | Find matching supplies |
| POST | `/deliveries` | Allocate supplies |
| GET | `/deliveries` | List deliveries |
| POST | `/deliveries/{id}/claim` | Claim delivery |
| PATCH | `/deliveries/{id}/complete` | Complete delivery |
| GET | `/dashboard/metrics` | Dashboard metrics |

## Local Setup

### Frontend

```bash
cd frontend
npm install
```

Create `.env`:

```env
VITE_API_URL=https://YOUR_API_ID.execute-api.ap-south-1.amazonaws.com/prod
```

Run:

```bash
npm run dev
```

### Backend

```bash
cd backend
npm install
sam build
sam deploy
```

Configure AWS credentials and region before deployment.

## Live Demo

Frontend: http://winterrelief-frontend-800321.s3-website.ap-south-1.amazonaws.com/

Backend: https://4ld2dzjqxk.execute-api.ap-south-1.amazonaws.com/prod/

## Demo Workflow

1. Register a donation.
2. Submit a shelter request.
3. Find a matching donation.
4. Allocate supplies.
5. Claim the delivery as a volunteer.
6. Complete delivery.
7. Review updated dashboard metrics.

## Future Improvements

- Authentication and role-based access
- Shelter and volunteer verification
- Geographic matching
- Delivery notifications
- HTTPS hosting through CloudFront
- More detailed inventory analytics

## Security Note

This is a hackathon prototype. Its demo API is unauthenticated and the S3 website is publicly accessible over HTTP. Use fictional demonstration data only.

---

Built for Winter Hacks 2026.
