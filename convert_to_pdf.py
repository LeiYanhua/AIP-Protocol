#!/usr/bin/env python3
"""
Simple Markdown to PDF converter using reportlab
"""

import os
import sys
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.enums import TA_LEFT, TA_CENTER
from reportlab.lib import colors
import markdown


def convert_md_to_pdf(input_file, output_file, title, author):
    """Convert Markdown file to PDF"""
    print(f"Converting {input_file} to {output_file}...")
    
    # Read Markdown file
    with open(input_file, 'r', encoding='utf-8') as f:
        md_content = f.read()
    
    # Convert Markdown to HTML
    html_content = markdown.markdown(md_content)
    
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
    
    heading2 = ParagraphStyle(
        'Heading2',
        parent=styles['Heading2'],
        fontSize=18,
        spaceAfter=15,
        textColor=colors.HexColor('#444444')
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
    story.append(Paragraph(html_content, body))
    
    # Build PDF
    doc.build(story)
    print(f"✓ Converted {input_file} to {output_file}")


def main():
    """Main function"""
    docs_dir = "C:\\Users\\yanhu\\Desktop\\iKnow\\packages\\aip-protocol\\docs"
    
    # Documents to convert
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
        },
        {
            "input": "FORMAL_GRAMMAR_ABNF.md",
            "output": "FORMAL_GRAMMAR_ABNF.pdf",
            "title": "AIP Protocol Formal Grammar (ABNF)",
            "author": "AIP Protocol Team"
        },
        {
            "input": "FORMAL_GRAMMAR_ABNF_CN.md",
            "output": "FORMAL_GRAMMAR_ABNF_CN.pdf",
            "title": "AIP 协议形式化语法 (ABNF)",
            "author": "AIP 协议团队"
        },
        {
            "input": "FAQ.md",
            "output": "FAQ.pdf",
            "title": "AIP Protocol FAQ",
            "author": "AIP Protocol Team"
        },
        {
            "input": "FAQ_CN.md",
            "output": "FAQ_CN.pdf",
            "title": "AIP 协议常见问题",
            "author": "AIP 协议团队"
        },
        {
            "input": "SECURITY_ADVISORY.md",
            "output": "SECURITY_ADVISORY.pdf",
            "title": "AIP Protocol Security Advisory",
            "author": "AIP Protocol Team"
        },
        {
            "input": "SECURITY_ADVISORY_CN.md",
            "output": "SECURITY_ADVISORY_CN.pdf",
            "title": "AIP 协议安全公告",
            "author": "AIP 协议团队"
        }
    ]
    
    # Install markdown if not available
    try:
        import markdown
    except ImportError:
        print("Installing markdown library...")
        import subprocess
        subprocess.check_call([sys.executable, "-m", "pip", "install", "markdown"])
        import markdown
    
    # Convert all documents
    for doc in documents:
        input_path = os.path.join(docs_dir, doc["input"])
        output_path = os.path.join(docs_dir, doc["output"])
        
        if os.path.exists(input_path):
            convert_md_to_pdf(input_path, output_path, doc["title"], doc["author"])
        else:
            print(f"✗ File not found: {input_path}")
    
    print("\nAll conversions completed!")


if __name__ == "__main__":
    main()
