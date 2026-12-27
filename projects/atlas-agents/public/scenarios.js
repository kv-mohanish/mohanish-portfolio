// Fictional sample corpus for demonstration, not external research.
export const scenarios={
  product:{query:"Compare cost, latency, conversion and risk across the three deployment options.",mode:"auto",documents:[
    {title:"Option A · Edge deployment",text:"Edge deployment costs $1,800 per month. Median latency is 110 ms. Conversion rate in the fictional pilot was 4.8%. Main risk is limited regional coverage."},
    {title:"Option B · Regional cloud",text:"Regional cloud costs $1,200 per month. Median latency is 230 ms. Conversion rate in the fictional pilot was 4.2%. The risk is vendor lock-in and maintenance complexity."},
    {title:"Option C · Managed platform",text:"Managed platform costs $2,500 per month. Median latency is 150 ms. Conversion rate in the fictional pilot was 4.5%. Risks include price changes and less control."}
  ]},
  research:{query:"Research customer support risks and opportunities using the incident notes.",mode:"auto",documents:[
    {title:"Incident review",text:"Customers reported delayed responses during peak hours. The support backlog reached 120 tickets. The main blocker was insufficient triage coverage."},
    {title:"Customer interviews",text:"Users frequently asked about billing and account access. Customers value self-service documentation and a clear escalation path. The top issue was duplicate status updates."},
    {title:"Operations proposal",text:"Offer self-service account guidance and route high-risk billing tickets to trained support staff. Track response time and customer satisfaction each week."}
  ]},
  answer:{query:"What does the policy say about returns and refunds?",mode:"auto",documents:[
    {title:"Returns policy",text:"Eligible items may be returned within 30 days of delivery. Final-sale merchandise cannot be returned. Return shipping is free for defective items."},
    {title:"Refund policy",text:"Refunds are issued within 5 business days after the returned item is received. Refunds are returned to the original payment method."}
  ]},
  custom:{query:"",mode:"auto",documents:[{title:"Source 1",text:""}]}
};
