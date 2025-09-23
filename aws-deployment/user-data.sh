#!/bin/bash

# EC2 User Data Script for Article Reader Backend
# This script runs when the EC2 instance starts

# Update system
yum update -y

# Install Node.js 18
curl -fsSL https://rpm.nodesource.com/setup_18.x | bash -
yum install -y nodejs

# Install Git
yum install -y git

# Install Docker
yum install -y docker
systemctl start docker
systemctl enable docker
usermod -a -G docker ec2-user

# Install Docker Compose
curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
chmod +x /usr/local/bin/docker-compose

# Create application directory
mkdir -p /opt/article-reader
cd /opt/article-reader

# Clone repository (you'll need to replace with your repo URL)
# git clone https://github.com/yourusername/article-reader.git .

# Create systemd service for the application
cat > /etc/systemd/system/article-reader.service << EOF
[Unit]
Description=Article Reader Backend
After=network.target

[Service]
Type=simple
User=ec2-user
WorkingDirectory=/opt/article-reader/backend
ExecStart=/usr/bin/node dist/server.js
Restart=always
RestartSec=10
Environment=NODE_ENV=production
Environment=PORT=3000

[Install]
WantedBy=multi-user.target
EOF

# Enable the service
systemctl enable article-reader

# Install CloudWatch agent for monitoring
wget https://s3.amazonaws.com/amazoncloudwatch-agent/amazon_linux/amd64/latest/amazon-cloudwatch-agent.rpm
rpm -U ./amazon-cloudwatch-agent.rpm

# Create CloudWatch config
cat > /opt/aws/amazon-cloudwatch-agent/etc/amazon-cloudwatch-agent.json << EOF
{
    "metrics": {
        "namespace": "ArticleReader",
        "metrics_collected": {
            "cpu": {
                "measurement": ["cpu_usage_idle", "cpu_usage_iowait", "cpu_usage_user", "cpu_usage_system"],
                "metrics_collection_interval": 60
            },
            "disk": {
                "measurement": ["used_percent"],
                "metrics_collection_interval": 60,
                "resources": ["*"]
            },
            "mem": {
                "measurement": ["mem_used_percent"],
                "metrics_collection_interval": 60
            }
        }
    },
    "logs": {
        "logs_collected": {
            "files": {
                "collect_list": [
                    {
                        "file_path": "/opt/article-reader/backend/logs/app.log",
                        "log_group_name": "/aws/ec2/article-reader",
                        "log_stream_name": "{instance_id}"
                    }
                ]
            }
        }
    }
}
EOF

echo "✅ EC2 instance setup complete!"
echo "📋 Manual steps required:"
echo "1. Clone your repository to /opt/article-reader"
echo "2. Install dependencies: cd backend && npm install"
echo "3. Build application: npm run build"
echo "4. Configure environment variables"
echo "5. Start service: systemctl start article-reader"
