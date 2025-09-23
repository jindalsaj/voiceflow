# 🚀 AWS Free Tier Deployment Guide

Deploy your Article Reader backend to AWS using **100% Free Tier** services.

## 📋 Prerequisites

1. **AWS Account** with Free Tier eligibility
2. **AWS CLI** installed and configured
3. **Git** repository with your code
4. **Domain name** (optional, for HTTPS)

## 💰 Cost Estimate: $0/month

All services used are within AWS Free Tier limits:
- EC2 t2.micro: 750 hours/month
- RDS t3.micro: 750 hours/month  
- Application Load Balancer: 750 hours/month
- 30GB EBS storage, 20GB RDS storage

## 🚀 Quick Deployment (CloudFormation)

### Step 1: Deploy Infrastructure

```bash
# Clone your repository
git clone <your-repo-url>
cd article-reader

# Deploy AWS infrastructure
aws cloudformation create-stack \
  --stack-name article-reader \
  --template-body file://aws-deployment/cloudformation-free-tier.yaml \
  --parameters ParameterKey=KeyName,ParameterValue=your-key-name \
               ParameterKey=DBUsername,ParameterValue=articlereader \
               ParameterKey=DBPassword,ParameterValue=YourSecurePassword123 \
  --capabilities CAPABILITY_IAM \
  --region us-east-1
```

### Step 2: Wait for Stack Creation

```bash
# Monitor stack creation (takes ~10-15 minutes)
aws cloudformation describe-stacks \
  --stack-name article-reader \
  --query 'Stacks[0].StackStatus'
```

### Step 3: Get Connection Details

```bash
# Get EC2 public IP
aws cloudformation describe-stacks \
  --stack-name article-reader \
  --query 'Stacks[0].Outputs[?OutputKey==`WebServerPublicIP`].OutputValue' \
  --output text

# Get database endpoint
aws cloudformation describe-stacks \
  --stack-name article-reader \
  --query 'Stacks[0].Outputs[?OutputKey==`DatabaseEndpoint`].OutputValue' \
  --output text
```

## 🔧 Manual Deployment Steps

### Step 1: Create EC2 Key Pair

```bash
# Create key pair for SSH access
aws ec2 create-key-pair \
  --key-name article-reader-key \
  --query 'KeyMaterial' \
  --output text > article-reader-key.pem

chmod 400 article-reader-key.pem
```

### Step 2: Deploy Application Code

```bash
# SSH into EC2 instance
ssh -i article-reader-key.pem ec2-user@<EC2-PUBLIC-IP>

# Clone repository
sudo su - ec2-user
cd /opt/article-reader
git clone <your-repo-url> .

# Install dependencies
cd backend
npm install
npm run build

# Set environment variables
sudo tee /opt/article-reader/backend/.env.production << EOF
NODE_ENV=production
PORT=3000
DATABASE_URL=postgresql://articlereader:YourPassword@<RDS-ENDPOINT>:5432/articlereader
DEEPGRAM_API_KEY=your-deepgram-key
ALLOWED_ORIGINS=https://your-domain.com,chrome-extension://
EOF

# Start application
npm start
```

### Step 3: Setup Process Manager

```bash
# Install PM2 for process management
npm install -g pm2

# Start application with PM2
pm2 start dist/server.js --name article-reader

# Save PM2 configuration
pm2 save
pm2 startup

# Enable auto-restart on boot
sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u ec2-user --hp /home/ec2-user
```

## 🌐 Setup Domain and HTTPS (Optional)

### Step 1: Configure Route 53

```bash
# Create hosted zone (costs $0.50/month)
aws route53 create-hosted-zone \
  --name your-domain.com \
  --caller-reference $(date +%s)
```

### Step 2: Request SSL Certificate

```bash
# Request certificate from ACM (free)
aws acm request-certificate \
  --domain-name your-domain.com \
  --domain-name *.your-domain.com \
  --validation-method DNS \
  --region us-east-1
```

### Step 3: Create Application Load Balancer

```bash
# Create ALB (free tier: 750 hours/month)
aws elbv2 create-load-balancer \
  --name article-reader-alb \
  --subnets subnet-12345 subnet-67890 \
  --security-groups sg-12345
```

## 📊 Monitoring Setup

### CloudWatch Alarms (Free Tier)

```bash
# CPU utilization alarm
aws cloudwatch put-metric-alarm \
  --alarm-name "ArticleReader-HighCPU" \
  --alarm-description "Alert when CPU exceeds 80%" \
  --metric-name CPUUtilization \
  --namespace AWS/EC2 \
  --statistic Average \
  --period 300 \
  --threshold 80 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 2

# Memory utilization alarm
aws cloudwatch put-metric-alarm \
  --alarm-name "ArticleReader-HighMemory" \
  --alarm-description "Alert when memory exceeds 80%" \
  --metric-name MemoryUtilization \
  --namespace CWAgent \
  --statistic Average \
  --period 300 \
  --threshold 80 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 2
```

## 🔄 Update Chrome Extension

Update your Chrome extension to use the production API:

```javascript
// In chrome-extension/background.js
const API_BASE_URL = 'https://your-domain.com/api';
// or
const API_BASE_URL = 'http://<EC2-PUBLIC-IP>:3000/api';
```

## 🚨 Free Tier Monitoring

Keep track of your usage to stay within free tier:

1. **EC2 Hours**: Max 750/month (1 t2.micro instance)
2. **RDS Hours**: Max 750/month (1 t3.micro instance)  
3. **Data Transfer**: Max 15GB/month outbound
4. **EBS Storage**: Max 30GB
5. **RDS Storage**: Max 20GB

## 🛠️ Troubleshooting

### Common Issues

1. **Connection Refused**: Check security groups allow port 3000
2. **Database Connection**: Verify RDS endpoint and credentials
3. **High Memory**: t2.micro has only 1GB RAM, optimize accordingly
4. **SSL Issues**: Ensure certificate is validated and attached to ALB

### Useful Commands

```bash
# Check application logs
sudo journalctl -u article-reader -f

# Check system resources
htop
df -h
free -m

# Test database connection
psql -h <RDS-ENDPOINT> -U articlereader -d articlereader

# Check application status
curl http://localhost:3000/health
```

## 🎉 Success!

Your Article Reader is now deployed on AWS Free Tier! 

- **Backend API**: `http://<EC2-IP>:3000`
- **Health Check**: `http://<EC2-IP>:3000/health`
- **Database**: PostgreSQL on RDS
- **Monitoring**: CloudWatch metrics and alarms

Remember to update your Chrome extension with the new API endpoint!
