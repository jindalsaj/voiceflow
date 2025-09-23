#!/bin/bash

# Article Reader AWS Deployment Commands
# Run these commands step by step

set -e

echo "🚀 Article Reader AWS Deployment"
echo "================================"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
REGION="us-east-1"
STACK_NAME="article-reader"
KEY_NAME="article-reader-key"
DB_USERNAME="articlereader"
DB_PASSWORD="SecurePassword123!"

echo -e "${BLUE}Step 1: Verify AWS Configuration${NC}"
echo "Running: aws sts get-caller-identity"
aws sts get-caller-identity

echo -e "\n${BLUE}Step 2: Create EC2 Key Pair${NC}"
echo "Creating key pair: $KEY_NAME"

# Check if key pair already exists
if aws ec2 describe-key-pairs --key-names $KEY_NAME --region $REGION &> /dev/null; then
    echo -e "${YELLOW}⚠️  Key pair $KEY_NAME already exists${NC}"
    read -p "Do you want to delete and recreate it? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        echo "Deleting existing key pair..."
        aws ec2 delete-key-pair --key-name $KEY_NAME --region $REGION
        echo "Creating new key pair..."
        aws ec2 create-key-pair --key-name $KEY_NAME --region $REGION --query 'KeyMaterial' --output text > ${KEY_NAME}.pem
        chmod 400 ${KEY_NAME}.pem
        echo -e "${GREEN}✅ New key pair created: ${KEY_NAME}.pem${NC}"
    else
        echo -e "${YELLOW}Using existing key pair${NC}"
    fi
else
    echo "Creating key pair..."
    aws ec2 create-key-pair --key-name $KEY_NAME --region $REGION --query 'KeyMaterial' --output text > ${KEY_NAME}.pem
    chmod 400 ${KEY_NAME}.pem
    echo -e "${GREEN}✅ Key pair created: ${KEY_NAME}.pem${NC}"
fi

echo -e "\n${BLUE}Step 3: Deploy CloudFormation Stack${NC}"
echo "Stack name: $STACK_NAME"
echo "Region: $REGION"
echo "This will take approximately 10-15 minutes..."

# Check if stack already exists
if aws cloudformation describe-stacks --stack-name $STACK_NAME --region $REGION &> /dev/null; then
    echo -e "${YELLOW}⚠️  Stack $STACK_NAME already exists${NC}"
    read -p "Do you want to update it? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        echo "Updating stack..."
        aws cloudformation update-stack \
          --stack-name $STACK_NAME \
          --template-body file://aws-deployment/cloudformation-free-tier.yaml \
          --parameters ParameterKey=KeyName,ParameterValue=$KEY_NAME \
                       ParameterKey=DBUsername,ParameterValue=$DB_USERNAME \
                       ParameterKey=DBPassword,ParameterValue=$DB_PASSWORD \
          --capabilities CAPABILITY_IAM \
          --region $REGION
        
        echo "Waiting for stack update to complete..."
        aws cloudformation wait stack-update-complete --stack-name $STACK_NAME --region $REGION
    else
        echo -e "${YELLOW}Skipping stack deployment${NC}"
    fi
else
    echo "Creating stack..."
    aws cloudformation create-stack \
      --stack-name $STACK_NAME \
      --template-body file://aws-deployment/cloudformation-free-tier.yaml \
      --parameters ParameterKey=KeyName,ParameterValue=$KEY_NAME \
                   ParameterKey=DBUsername,ParameterValue=$DB_USERNAME \
                   ParameterKey=DBPassword,ParameterValue=$DB_PASSWORD \
      --capabilities CAPABILITY_IAM \
      --region $REGION
    
    echo "Waiting for stack creation to complete..."
    aws cloudformation wait stack-create-complete --stack-name $STACK_NAME --region $REGION
fi

echo -e "${GREEN}✅ CloudFormation stack deployed successfully!${NC}"

echo -e "\n${BLUE}Step 4: Get Deployment Information${NC}"

# Get outputs
EC2_IP=$(aws cloudformation describe-stacks \
  --stack-name $STACK_NAME \
  --region $REGION \
  --query 'Stacks[0].Outputs[?OutputKey==`WebServerPublicIP`].OutputValue' \
  --output text)

DB_ENDPOINT=$(aws cloudformation describe-stacks \
  --stack-name $STACK_NAME \
  --region $REGION \
  --query 'Stacks[0].Outputs[?OutputKey==`DatabaseEndpoint`].OutputValue' \
  --output text)

APP_URL=$(aws cloudformation describe-stacks \
  --stack-name $STACK_NAME \
  --region $REGION \
  --query 'Stacks[0].Outputs[?OutputKey==`ApplicationURL`].OutputValue' \
  --output text)

echo -e "${GREEN}🎉 Deployment Information:${NC}"
echo "================================"
echo "EC2 Public IP: $EC2_IP"
echo "Database Endpoint: $DB_ENDPOINT"
echo "Application URL: $APP_URL"
echo "SSH Command: ssh -i ${KEY_NAME}.pem ec2-user@$EC2_IP"

echo -e "\n${BLUE}Step 5: Next Steps${NC}"
echo "1. SSH into the EC2 instance: ssh -i ${KEY_NAME}.pem ec2-user@$EC2_IP"
echo "2. Deploy your application code (see instructions below)"
echo "3. Update Chrome extension with new API endpoint: $APP_URL"

echo -e "\n${YELLOW}📋 Application Deployment Commands:${NC}"
echo "Run these commands on the EC2 instance:"
echo ""
echo "# Clone repository"
echo "cd /opt/article-reader"
echo "sudo git clone https://github.com/yourusername/article-reader.git ."
echo "sudo chown -R ec2-user:ec2-user /opt/article-reader"
echo ""
echo "# Install dependencies and build"
echo "cd backend"
echo "npm install"
echo "npm run build"
echo ""
echo "# Create production environment file"
echo "cat > .env.production << EOF"
echo "NODE_ENV=production"
echo "PORT=3000"
echo "DATABASE_URL=postgresql://$DB_USERNAME:$DB_PASSWORD@$DB_ENDPOINT:5432/articlereader"
echo "DEEPGRAM_API_KEY=b67e54d767bda37df1d2c240ab70ac85bf48d838"
echo "ALLOWED_ORIGINS=chrome-extension://,http://localhost:3000"
echo "EOF"
echo ""
echo "# Install PM2 and start application"
echo "sudo npm install -g pm2"
echo "pm2 start dist/server.js --name article-reader"
echo "pm2 save"
echo "pm2 startup"

echo -e "\n${GREEN}🚀 Ready to deploy! Run this script to start the deployment.${NC}"
