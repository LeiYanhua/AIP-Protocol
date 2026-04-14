#!/usr/bin/env python3
"""
Simple Markdown to PDF converter using reportlab - ignores anchor links
"""

import os
import sys
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
from reportlab.lib.enums import TA_LEFT, TA_CENTER
from reportlab.lib import colors


def convert_md_to_pdf(input_file, output_file, title, author):
    """Convert Markdown file to PDF (simplified version)"""
    print(f"Converting {input_file} to {output_file}...")
    
    # Read Markdown file
    with open(input_file, 'r', encoding='utf-8') as f:
        md_content = f.read()
    
    # Simple text processing
    lines = md_content.split('\n')
    processed_lines = []
    
    for line in lines:
        # Skip links and anchors
        if '[' in line and ']' in line and '(' in line and ')' in line:
            # Extract text from links
            text = line.split('[')[1].split(']')[0]
            processed_lines.append(text)
        elif '#' in line:
            # Headers
            level = line.count('#')
            text = line.strip('# ')
            processed_lines.append(f"{'=' * level} {text}")
        else:
            processed_lines.append(line)
    
    # Create PDF document
    doc = SimpleDocTemplate(
        output_file,
        pagesize=A4,
        rightMargin=inch,
        leftMargin=inch,
        topMargin=inch,
        bottomMargin=inch
    )
    
    # Styles
    styles = getSampleStyleSheet()
    
    # Custom styles
    heading1 = ParagraphStyle(
        'Heading1',
        parent=styles['Heading1'],
        fontSize=24,
        spaceAfter=20,
        textColor=colors.HexColor('#333333')
    )
    
    body = ParagraphStyle(
        'BodyText',
        parent=styles['BodyText'],
        fontSize=12,
        leading=18,
        textColor=colors.HexColor('#333333')
    )
    
    # Build PDF content
    story = []
    
    # Title page
    story.append(Paragraph(title, heading1))
    story.append(Spacer(1, 0.5*inch))
    story.append(Paragraph(f"Author: {author}", body))
    story.append(Spacer(1, 1*inch))
    
    # Add content
    for line in processed_lines:
        if line.strip():
            story.append(Paragraph(line, body))
            story.append(Spacer(1, 0.1*inch))
    
    # Build PDF
    doc.build(story)
    print(f"✓ Converted {input_file} to {output_file}")


def main():
    """Main function"""
    docs_dir = "C:\\Users\\yanhu\\Desktop\\iKnow\\packages\\aip-protocol\\docs"
    
    # Documents to convert (focus on main documents first)
    documents = [
        {
            "input": "AIP_PROTOCOL_SPECIFICATION_V1.md",
            "output": "AIP_PROTOCOL_SPECIFICATION_V1.pdf",
            "title": "AIP Protocol Specification v1.0",
            "author": "AIP Protocol Team"
        },
        {
            "input": "AIP_PROTOCOL_SPECIFICATION_V1_CN.md",
            "output": "AIP_PROTOCOL_SPECIFICATION_V1_CN.pdf",
            "title": "AIP 协议规范 v1.0",
            "author": "AIP 协议团队"
        },
        {
            "input": "QUICK_START_GUIDE.md",
            "output": "QUICK_START_GUIDE.pdf",
            "title": "AIP Protocol Quick Start Guide",
            "author": "AIP Protocol Team"
        },
        {
            "input": "QUICK_START_GUIDE_CN.md",
            "output": "QUICK_START_GUIDE_CN.pdf",
            "title": "AIP 协议快速开始指南",
            "author": "AIP 协议团队"
        },
        {
            "input": "SECURITY_GUIDE.md",
            "output": "SECURITY_GUIDE.pdf",
            "title": "AIP Protocol Security Guide",
            "author": "AIP Protocol Team"
        },
        {
            "input": "SECURITY_GUIDE_CN.md",
            "output": "SECURITY_GUIDE_CN.pdf",
            "title": "AIP 协议安全指南",
            "author": "AIP 协议团队"
        }
    ]
    
    # Convert all documents
    for doc in documents:
        input_path = os.path.join(docs_dir, doc["input"])
        output_path = os.path.join(docs_dir, doc["output"])
        
        if os.path.exists(input_path):
            try:
                convert_md_to_pdf(input_path, output_path, doc["title"], doc["author"])
            except Exception as e:
                print(f"✗ Error converting {input_path}: {str(e)}")
        else:
            print(f"✗ File not found: {input_path}")
    
    print("\nConversion completed!")


if __name__ == "__main__":
    main()
