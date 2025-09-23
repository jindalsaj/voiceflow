# AWS Free Tier Deployment Guide

## 🆓 Free Tier Resources Used

### EC2 Instance
- **Type**: t2.micro (1 vCPU, 1GB RAM)
- **Free Tier**: 750 hours/month (24/7 for 1 instance)
- **Storage**: 30GB EBS (Free Tier: 30GB)

### RDS Database
- **Type**: db.t3.micro PostgreSQL
- **Free Tier**: 750 hours/month, 20GB storage
- **Backup**: 20GB automated backups

### Application Load Balancer
- **Free Tier**: 750 hours/month
- **Data Processing**: 15GB/month
- **Provides**: HTTPS/SSL termination

### Route 53 (Optional)
- **Free Tier**: 1 hosted zone
- **Cost**: $0.50/month for hosted zone (only if using custom domain)

## 💰 Monthly Cost Estimate

| Service | Free Tier Usage | Cost |
|---------|----------------|------|
| EC2 t2.micro | 750 hours | $0 |
| RDS t3.micro | 750 hours | $0 |
| EBS Storage | 30GB | $0 |
| RDS Storage | 20GB | $0 |
| ALB | 750 hours | $0 |
| Data Transfer | <15GB | $0 |
| **Total** | | **$0/month** |

## 🚨 Free Tier Limits to Watch

1. **EC2 Hours**: 750/month (don't run multiple instances)
2. **RDS Hours**: 750/month (single database instance)
3. **Data Transfer**: 15GB/month outbound
4. **EBS Storage**: 30GB total
5. **RDS Storage**: 20GB total

## 📊 Monitoring Setup

We'll set up CloudWatch alarms to monitor:
- CPU usage (stay under 80%)
- Memory usage (stay under 80%)
- Network traffic (stay under 15GB/month)
- Database connections
- API request rates
