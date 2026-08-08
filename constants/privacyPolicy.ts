// Privacy Policy content for Selah. This MUST stay in sync with the hosted
// version (privacy-policy2.html). Generated via Termly and transcribed into
// structured blocks so the legal screen can render it natively (no WebView).
// Contact: selahsupport.app@gmail.com

export type LegalBlock =
  | { k: 'h1'; t: string } // numbered section heading
  | { k: 'h2'; t: string } // sub-heading
  | { k: 'em'; t: string } // italic "In Short" summary
  | { k: 'p'; t: string } // body paragraph
  | { k: 'li'; t: string }; // bullet item

export const PRIVACY_LAST_UPDATED = 'July 22, 2026';

export const PRIVACY_POLICY: LegalBlock[] = [
  {
    k: 'p',
    t: "This Privacy Notice for Selah ('we', 'us', or 'our'), describes how and why we might access, collect, store, use, and/or share ('process') your personal information when you use our services ('Services'), including when you:",
  },
  { k: 'li', t: 'Download and use our mobile application (Selah), or any other application of ours that links to this Privacy Notice.' },
  {
    k: 'li',
    t: 'Use Selah. Selah is a mobile application that helps people read and engage with the Bible. It provides Scripture reading across multiple translations, guided reading plans, verse highlights and personal notes, AI-assisted explanations and reflections, Scripture questions and answers, and short prayers and devotionals. You can use Selah as a guest with profile, library, reading-progress, and journey data stored on your device, or create an account to sync that data across your devices.',
  },
  { k: 'li', t: 'Engage with us in other related ways, including any marketing or events.' },
  {
    k: 'p',
    t: 'Questions or concerns? Reading this Privacy Notice will help you understand your privacy rights and choices. We are responsible for making decisions about how your personal information is processed. If you do not agree with our policies and practices, please do not use our Services. If you still have any questions or concerns, please contact us at selahsupport.app@gmail.com.',
  },

  { k: 'h1', t: 'SUMMARY OF KEY POINTS' },
  {
    k: 'em',
    t: 'This summary provides key points from our Privacy Notice, but you can find out more details about any of these topics in the sections below.',
  },
  {
    k: 'p',
    t: 'What personal information do we process? When you visit, use, or navigate our Services, we may process personal information depending on how you interact with us and the Services, the choices you make, and the products and features you use.',
  },
  {
    k: 'p',
    t: "Do we process any sensitive personal information? Some of the information may be considered 'special' or 'sensitive' in certain jurisdictions, for example your racial or ethnic origins, sexual orientation, and religious beliefs. We may process sensitive personal information when necessary with your consent or as otherwise permitted by applicable law.",
  },
  { k: 'p', t: 'Do we collect any information from third parties? We do not collect any information from third parties.' },
  {
    k: 'p',
    t: 'How do we process your information? We process your information to provide, improve, and administer our Services, communicate with you, for security and fraud prevention, and to comply with law. We may also process your information for other purposes with your consent. We process your information only when we have a valid legal reason to do so.',
  },
  {
    k: 'p',
    t: 'In what situations and with which parties do we share personal information? We may share information in specific situations and with specific categories of third parties.',
  },
  {
    k: 'p',
    t: 'How do we keep your information safe? We have adequate organisational and technical processes and procedures in place to protect your personal information. However, no electronic transmission over the internet or information storage technology can be guaranteed to be 100% secure.',
  },
  {
    k: 'p',
    t: 'What are your rights? Depending on where you are located geographically, the applicable privacy law may mean you have certain rights regarding your personal information.',
  },
  {
    k: 'p',
    t: 'How do you exercise your rights? The easiest way to exercise your rights is by submitting a data subject access request, or by contacting us. We will consider and act upon any request in accordance with applicable data protection laws.',
  },

  { k: 'h1', t: '1. WHAT INFORMATION DO WE COLLECT?' },
  { k: 'h2', t: 'Personal information you disclose to us' },
  { k: 'em', t: 'In Short: We collect personal information that you provide to us.' },
  {
    k: 'p',
    t: 'We collect personal information that you voluntarily provide to us when you register on the Services, express an interest in obtaining information about us or our products and Services, when you participate in activities on the Services, or otherwise when you contact us.',
  },
  {
    k: 'p',
    t: 'Personal Information Provided by You. The personal information that we collect depends on the context of your interactions with us and the Services, the choices you make, and the products and features you use. The personal information we collect may include the following:',
  },
  { k: 'li', t: 'names' },
  { k: 'li', t: 'email addresses' },
  { k: 'li', t: 'contact or authentication data' },
  { k: 'li', t: 'user-generated content (notes, highlights, reflections, saved insights)' },
  { k: 'li', t: 'free-text input for AI features (prayers, questions, reflections)' },
  { k: 'li', t: 'onboarding preferences (reasons for use, spiritual needs, goals)' },
  { k: 'li', t: 'religious or spiritual information voluntarily provided' },
  { k: 'h2', t: 'Guest mode' },
  {
    k: 'p',
    t: 'When you continue as a guest, your onboarding profile, Bible preferences, reading progress, highlights, notes, saved reflections and insights, question history, and journeys are stored on your device and are not synchronized to our cloud database. We create a pseudonymous Supabase authentication identifier and store per-feature AI usage totals linked to that identifier so we can authenticate requests, enforce free-use limits, and prevent abuse. These counters do not contain your profile, library, or journey content.',
  },
  {
    k: 'p',
    t: 'If you choose to use an AI feature as a guest, the text and context needed to answer that request are transmitted to our AI Service Providers as described in section 5. Creating an account enables cloud synchronization of the device-local app data. You can permanently remove your local guest data, anonymous identifier, and AI usage history from the Data & Privacy section in the app.',
  },
  {
    k: 'p',
    t: 'Sensitive Information. When necessary, with your consent or as otherwise permitted by applicable law, we process the following categories of sensitive information:',
  },
  { k: 'li', t: 'information revealing religious or philosophical beliefs' },
  {
    k: 'p',
    t: "Social Media Login Data. We provide you with the option to register and log in using your existing Google or Apple account. If you choose to register in this way, we will collect certain profile information about you from that provider, as described in the section called 'HOW DO WE HANDLE YOUR SOCIAL LOGINS?' below.",
  },
  {
    k: 'p',
    t: 'Application Data. If you use our application(s), we also may collect the following information if you choose to provide us with access or permission:',
  },
  {
    k: 'li',
    t: "Mobile Device Data. We automatically collect device information (such as your mobile device ID, model, and manufacturer), operating system, version information and system configuration information, device and application identification numbers, browser type and version, hardware model, Internet service provider and/or mobile carrier, and Internet Protocol (IP) address (or proxy server). If you are using our application(s), we may also collect information about the phone network associated with your mobile device, your mobile device's operating system or platform, the type of mobile device you use, your mobile device's unique device ID, and information about the features of our application(s) you accessed.",
  },
  {
    k: 'li',
    t: "Push Notifications. We may request to send you push notifications regarding your account or certain features of the application(s). If you wish to opt out from receiving these types of communications, you may turn them off in your device's settings.",
  },
  {
    k: 'p',
    t: 'This information is primarily needed to maintain the security and operation of our application(s), for troubleshooting, and for our internal analytics and reporting purposes.',
  },
  {
    k: 'p',
    t: 'All personal information that you provide to us must be true, complete, and accurate, and you must notify us of any changes to such personal information.',
  },
  { k: 'h2', t: 'Information automatically collected' },
  {
    k: 'em',
    t: 'In Short: Some information — such as your Internet Protocol (IP) address and/or browser and device characteristics — is collected automatically when you visit our Services.',
  },
  {
    k: 'p',
    t: 'We automatically collect certain information when you visit, use, or navigate the Services. This information does not reveal your specific identity (like your name or contact information) but may include device and usage information, such as your IP address, browser and device characteristics, operating system, language preferences, referring URLs, device name, country, location, information about how and when you use our Services, and other technical information. This information is primarily needed to maintain the security and operation of our Services, and for our internal analytics and reporting purposes.',
  },
  { k: 'p', t: 'The information we collect includes:' },
  {
    k: 'li',
    t: "Log and Usage Data. Log and usage data is service-related, diagnostic, usage, and performance information our servers automatically collect when you access or use our Services and which we record in log files. Depending on how you interact with us, this log data may include your IP address, device information, browser type, and settings and information about your activity in the Services (such as the date/time stamps associated with your usage, pages and files viewed, searches, and other actions you take such as which features you use), device event information (such as system activity, error reports (sometimes called 'crash dumps'), and hardware settings).",
  },
  {
    k: 'li',
    t: 'Device Data. We collect device data such as information about your computer, phone, tablet, or other device you use to access the Services. Depending on the device used, this device data may include information such as your IP address (or proxy server), device and application identification numbers, location, browser type, hardware model, Internet service provider and/or mobile carrier, operating system, and system configuration information.',
  },
  { k: 'h2', t: 'Product analytics' },
  {
    k: 'p',
    t: "We use PostHog, a product analytics provider, to understand how our Services are used so we can improve them. PostHog receives usage events from the app — such as the screens you visit and the features you use (for example, completing onboarding, starting a reading journey, or requesting an explanation) — together with device information and a pseudonymous identifier (your authentication identifier, including in guest mode). To make individual analytics profiles recognisable to our team, we also attach the first name you enter during onboarding to your analytics profile (including in guest mode), along with coarse profile attributes such as your reason for joining, experience level, sign-in method, and current Bible translation. Beyond this, events describe your actions at a coarse level only: we do not send PostHog your email address, the content of your prayers, reflections, questions, notes, highlights, or AI conversations, or verse-level detail about your reading. This information is processed on PostHog's servers in the United States. You may object to this processing, or request deletion of your analytics data (including the first name attached to your analytics profile), at any time by contacting us at selahsupport.app@gmail.com.",
  },
  { k: 'h2', t: 'Support messages' },
  {
    k: 'p',
    t: 'When you deliberately submit feedback or a problem report, we send your message and the information needed to review it to our support database. It may also include your account identifier, name and email address if available, app version, and device platform. We use this information only to investigate the report, improve the Services, respond to you when needed, and meet our legal obligations.',
  },
  { k: 'h2', t: 'Google API' },
  {
    k: 'p',
    t: 'Our use of information received from Google APIs will adhere to the Google API Services User Data Policy, including the Limited Use requirements.',
  },

  { k: 'h1', t: '2. HOW DO WE PROCESS YOUR INFORMATION?' },
  {
    k: 'em',
    t: 'In Short: We process your information to provide, improve, and administer our Services, communicate with you, for security and fraud prevention, and to comply with law. We may also process your information for other purposes only with your prior explicit consent.',
  },
  { k: 'p', t: 'We process your personal information for a variety of reasons, depending on how you interact with our Services, including:' },
  {
    k: 'li',
    t: 'To facilitate account creation and authentication and otherwise manage user accounts. We may process your information so you can create and log in to your account, as well as keep your account in working order.',
  },
  { k: 'li', t: 'To deliver and facilitate delivery of services to the user. We may process your information to provide you with the requested service.' },
  {
    k: 'li',
    t: 'To respond to user inquiries/offer support to users. We may process your information to respond to your inquiries and solve any potential issues you might have with the requested service.',
  },
  {
    k: 'li',
    t: 'To send administrative information to you. We may process your information to send you details about our products and services, changes to our terms and policies, and other similar information.',
  },
  { k: 'li', t: 'To request feedback. We may process your information when necessary to request feedback and to contact you about your use of our Services.' },
  { k: 'li', t: 'To protect our Services. We may process your information as part of our efforts to keep our Services safe and secure, including fraud monitoring and prevention.' },
  { k: 'li', t: 'To identify usage trends. We may process information about how you use our Services to better understand how they are being used so we can improve them.' },
  {
    k: 'li',
    t: "To save or protect an individual's vital interest. We may process your information when necessary to save or protect an individual's vital interest, such as to prevent harm.",
  },

  { k: 'h1', t: '3. WHAT LEGAL BASES DO WE RELY ON TO PROCESS YOUR INFORMATION?' },
  {
    k: 'em',
    t: 'In Short: We only process your personal information when we believe it is necessary and we have a valid legal reason (i.e. legal basis) to do so under applicable law, like with your consent, to comply with laws, to provide you with services to enter into or fulfil our contractual obligations, to protect your rights, or to fulfil our legitimate business interests.',
  },
  { k: 'h2', t: 'If you are located in the EU or UK, this section applies to you.' },
  {
    k: 'p',
    t: 'The General Data Protection Regulation (GDPR) and UK GDPR require us to explain the valid legal bases we rely on in order to process your personal information. As such, we may rely on the following legal bases to process your personal information:',
  },
  { k: 'li', t: 'Consent. We may process your information if you have given us permission (i.e. consent) to use your personal information for a specific purpose. You can withdraw your consent at any time.' },
  {
    k: 'li',
    t: 'Performance of a Contract. We may process your personal information when we believe it is necessary to fulfil our contractual obligations to you, including providing our Services or at your request prior to entering into a contract with you.',
  },
  {
    k: 'li',
    t: 'Legitimate Interests. We may process your information when we believe it is reasonably necessary to achieve our legitimate business interests and those interests do not outweigh your interests and fundamental rights and freedoms. For example, we may process your personal information to analyse how our Services are used so we can improve them to engage and retain users, diagnose problems and/or prevent fraudulent activities, and understand how our users use our products and services so we can improve user experience.',
  },
  {
    k: 'li',
    t: 'Legal Obligations. We may process your information where we believe it is necessary for compliance with our legal obligations, such as to cooperate with a law enforcement body or regulatory agency, exercise or defend our legal rights, or disclose your information as evidence in litigation in which we are involved.',
  },
  {
    k: 'li',
    t: 'Vital Interests. We may process your information where we believe it is necessary to protect your vital interests or the vital interests of a third party, such as situations involving potential threats to the safety of any person.',
  },
  { k: 'h2', t: 'If you are located in Canada, this section applies to you.' },
  {
    k: 'p',
    t: 'We may process your information if you have given us specific permission (i.e. express consent) to use your personal information for a specific purpose, or in situations where your permission can be inferred (i.e. implied consent). You can withdraw your consent at any time.',
  },
  { k: 'p', t: 'In some exceptional cases, we may be legally permitted under applicable law to process your information without your consent, including, for example:' },
  { k: 'li', t: 'If collection is clearly in the interests of an individual and consent cannot be obtained in a timely way' },
  { k: 'li', t: 'For investigations and fraud detection and prevention' },
  { k: 'li', t: 'For business transactions provided certain conditions are met' },
  { k: 'li', t: 'If it is contained in a witness statement and the collection is necessary to assess, process, or settle an insurance claim' },
  { k: 'li', t: 'For identifying injured, ill, or deceased persons and communicating with next of kin' },
  { k: 'li', t: 'If we have reasonable grounds to believe an individual has been, is, or may be victim of financial abuse' },
  {
    k: 'li',
    t: 'If it is reasonable to expect collection and use with consent would compromise the availability or the accuracy of the information and the collection is reasonable for purposes related to investigating a breach of an agreement or a contravention of the laws of Canada or a province',
  },
  { k: 'li', t: 'If disclosure is required to comply with a subpoena, warrant, court order, or rules of the court relating to the production of records' },
  {
    k: 'li',
    t: 'If it was produced by an individual in the course of their employment, business, or profession and the collection is consistent with the purposes for which the information was produced',
  },
  { k: 'li', t: 'If the collection is solely for journalistic, artistic, or literary purposes' },
  { k: 'li', t: 'If the information is publicly available and is specified by the regulations' },
  { k: 'li', t: 'We may disclose de-identified information for approved research or statistics projects, subject to ethics oversight and confidentiality commitments' },

  { k: 'h1', t: '4. WHEN AND WITH WHOM DO WE SHARE YOUR PERSONAL INFORMATION?' },
  { k: 'em', t: 'In Short: We may share information in specific situations described in this section and/or with the following categories of third parties.' },
  {
    k: 'p',
    t: "Vendors, Consultants, and Other Third-Party Service Providers. We may share your data with third-party vendors, service providers, contractors, or agents ('third parties') who perform services for us or on our behalf and require access to such information to do that work. We have contracts in place with our third parties, which are designed to help safeguard your personal information. This means that they cannot do anything with your personal information unless we have instructed them to do it. They will also not share your personal information with any organisation apart from us. They also commit to protect the data they hold on our behalf and to retain it for the period we instruct.",
  },
  { k: 'p', t: 'The categories of third parties we may share personal information with are as follows:' },
  { k: 'li', t: 'AI Platforms' },
  { k: 'li', t: 'Cloud Computing Services' },
  { k: 'li', t: 'Data Storage Service Providers' },
  { k: 'li', t: 'Performance Monitoring Tools' },
  { k: 'li', t: 'Product Analytics Services' },
  { k: 'li', t: 'User Account Registration & Authentication Services' },
  { k: 'p', t: 'We also may need to share your personal information in the following situations:' },
  {
    k: 'li',
    t: 'Business Transfers. We may share or transfer your information in connection with, or during negotiations of, any merger, sale of company assets, financing, or acquisition of all or a portion of our business to another company.',
  },

  { k: 'h1', t: '5. DO WE OFFER ARTIFICIAL INTELLIGENCE-BASED PRODUCTS?' },
  { k: 'em', t: 'In Short: We offer products, features, or tools powered by artificial intelligence, machine learning, or similar technologies.' },
  {
    k: 'p',
    t: "As part of our Services, we offer products, features, or tools powered by artificial intelligence, machine learning, or similar technologies (collectively, 'AI Products'). These tools are designed to enhance your experience and provide you with innovative solutions. The terms in this Privacy Notice govern your use of the AI Products within our Services.",
  },
  { k: 'h2', t: 'Use of AI Technologies' },
  {
    k: 'p',
    t: "We provide the AI Products through third-party service providers ('AI Service Providers'). We use OpenRouter to route requests to underlying AI model providers, including Google (Gemini). As outlined in this Privacy Notice, your input, output, and personal information will be shared with and processed by these AI Service Providers to enable your use of our AI Products for purposes outlined in 'WHAT LEGAL BASES DO WE RELY ON TO PROCESS YOUR PERSONAL INFORMATION?' These AI Service Providers may process this information on servers located outside your country of residence, including in the United States and the European Union. You must not use the AI Products in any way that violates the terms or policies of any AI Service Provider.",
  },
  { k: 'h2', t: 'Our AI Products' },
  { k: 'p', t: 'Our AI Products are designed for the following functions:' },
  { k: 'li', t: 'Generating reflections, explanations, and responses to spiritual questions and prayers' },
  { k: 'li', t: 'Providing personalised insights based on the content and preferences you share' },
  { k: 'h2', t: 'How We Process Your Data Using AI' },
  {
    k: 'p',
    t: "All personal information processed using our AI Products is handled in line with our Privacy Notice and our agreement with third parties. This ensures high security and safeguards your personal information throughout the process, giving you peace of mind about your data's safety.",
  },
  { k: 'h2', t: 'How to Opt Out' },
  { k: 'p', t: 'We believe in giving you the power to decide how your data is used. To opt out, you can:' },
  { k: 'li', t: 'Log in to your account settings and update your user account' },
  { k: 'li', t: 'Contact us using the contact information provided' },

  { k: 'h1', t: '6. HOW DO WE HANDLE YOUR SOCIAL LOGINS?' },
  { k: 'em', t: 'In Short: If you choose to register or log in to our Services using a social media account, we may have access to certain information about you.' },
  {
    k: 'p',
    t: 'Our Services offer you the ability to register and log in using your Google or Apple account. Where you choose to do this, we will receive certain profile information about you from that provider. The profile information we receive will typically include your name, email address, and (where available) your profile picture. If you sign in with Apple, you may choose to hide your email address, in which case Apple will provide us with a private relay email address instead of your personal one.',
  },
  {
    k: 'p',
    t: 'We will use the information we receive only for the purposes that are described in this Privacy Notice or that are otherwise made clear to you on the relevant Services. Please note that we do not control, and are not responsible for, other uses of your personal information by your third-party social media provider. We recommend that you review their privacy notice to understand how they collect, use, and share your personal information, and how you can set your privacy preferences on their sites and apps.',
  },

  { k: 'h1', t: '7. IS YOUR INFORMATION TRANSFERRED INTERNATIONALLY?' },
  { k: 'em', t: 'In Short: We may transfer, store, and process your information in countries other than your own.' },
  {
    k: 'p',
    t: "Our servers are located in Japan and the United States. Regardless of your location, please be aware that your information may be transferred to, stored by, and processed by us in our facilities and in the facilities of the third parties with whom we may share your personal information (see 'WHEN AND WITH WHOM DO WE SHARE YOUR PERSONAL INFORMATION?' above), including facilities in the United States, Japan, and other countries.",
  },
  {
    k: 'p',
    t: 'If you are a resident in the European Economic Area (EEA), United Kingdom (UK), or Switzerland, then these countries may not necessarily have data protection laws or other similar laws as comprehensive as those in your country. However, we will take all necessary measures to protect your personal information in accordance with this Privacy Notice and applicable law.',
  },
  { k: 'h2', t: "European Commission's Standard Contractual Clauses" },
  {
    k: 'p',
    t: "We have implemented measures to protect your personal information, including by using the European Commission's Standard Contractual Clauses for transfers of personal information between our group companies and between us and our third-party providers. These clauses require all recipients to protect all personal information that they process originating from the EEA or UK in accordance with European data protection laws and regulations. Our Standard Contractual Clauses can be provided upon request. We have implemented similar appropriate safeguards with our third-party service providers and partners and further details can be provided upon request.",
  },

  { k: 'h1', t: '8. HOW LONG DO WE KEEP YOUR INFORMATION?' },
  { k: 'em', t: 'In Short: We keep your information for as long as necessary to fulfil the purposes outlined in this Privacy Notice unless otherwise required by law.' },
  {
    k: 'p',
    t: 'We will only keep your personal information for as long as it is necessary for the purposes set out in this Privacy Notice, unless a longer retention period is required or permitted by law (such as tax, accounting, or other legal requirements). No purpose in this notice will require us keeping your personal information for longer than the period of time in which users have an account with us.',
  },
  {
    k: 'p',
    t: 'When we have no ongoing legitimate business need to process your personal information, we will either delete or anonymise such information, or, if this is not possible (for example, because your personal information has been stored in backup archives), then we will securely store your personal information and isolate it from any further processing until deletion is possible.',
  },

  { k: 'h1', t: '9. HOW DO WE KEEP YOUR INFORMATION SAFE?' },
  { k: 'em', t: 'In Short: We aim to protect your personal information through a system of organisational and technical security measures.' },
  {
    k: 'p',
    t: 'We have implemented appropriate and reasonable technical and organisational security measures designed to protect the security of any personal information we process. However, despite our safeguards and efforts to secure your information, no electronic transmission over the Internet or information storage technology can be guaranteed to be 100% secure, so we cannot promise or guarantee that hackers, cybercriminals, or other unauthorised third parties will not be able to defeat our security and improperly collect, access, steal, or modify your information. Although we will do our best to protect your personal information, transmission of personal information to and from our Services is at your own risk. You should only access the Services within a secure environment.',
  },

  { k: 'h1', t: '10. DO WE COLLECT INFORMATION FROM MINORS?' },
  { k: 'em', t: 'In Short: We do not knowingly collect data from or market to children under 13 years of age.' },
  {
    k: 'p',
    t: "We do not knowingly collect, solicit data from, or market to children under 13 years of age, nor do we knowingly sell such personal information. By using the Services, you represent that you are at least 13 years of age. If you are under the age of 18, you represent that you have your parent's or guardian's permission to use the Services. If we learn that personal information from users less than 13 years of age has been collected, we will deactivate the account and take reasonable measures to promptly delete such data from our records. If you become aware of any data we may have collected from children under age 13, please contact us at selahsupport.app@gmail.com.",
  },

  { k: 'h1', t: '11. WHAT ARE YOUR PRIVACY RIGHTS?' },
  {
    k: 'em',
    t: 'In Short: Depending on your state of residence in the US or in some regions, such as the European Economic Area (EEA), United Kingdom (UK), Switzerland, and Canada, you have rights that allow you greater access to and control over your personal information. You may review, change, or terminate your account at any time, depending on your country, province, or state of residence.',
  },
  {
    k: 'p',
    t: "In some regions (like the EEA, UK, Switzerland, and Canada), you have certain rights under applicable data protection laws. These may include the right (i) to request access and obtain a copy of your personal information, (ii) to request rectification or erasure; (iii) to restrict the processing of your personal information; (iv) if applicable, to data portability; and (v) not to be subject to automated decision-making. If a decision that produces legal or similarly significant effects is made solely by automated means, we will inform you, explain the main factors, and offer a simple way to request human review. In certain circumstances, you may also have the right to object to the processing of your personal information. You can make such a request by contacting us by using the contact details provided in the section 'HOW CAN YOU CONTACT US ABOUT THIS NOTICE?' below.",
  },
  { k: 'p', t: 'We will consider and act upon any request in accordance with applicable data protection laws.' },
  {
    k: 'p',
    t: 'If you are located in the EEA or UK and you believe we are unlawfully processing your personal information, you also have the right to complain to your Member State data protection authority or UK data protection authority. If you are located in Switzerland, you may contact the Federal Data Protection and Information Commissioner.',
  },
  { k: 'h2', t: 'Withdrawing your consent' },
  {
    k: 'p',
    t: "If we are relying on your consent to process your personal information, which may be express and/or implied consent depending on the applicable law, you have the right to withdraw your consent at any time. You can withdraw your consent at any time by contacting us by using the contact details provided in the section 'HOW CAN YOU CONTACT US ABOUT THIS NOTICE?' below. However, please note that this will not affect the lawfulness of the processing before its withdrawal nor, when applicable law allows, will it affect the processing of your personal information conducted in reliance on lawful processing grounds other than consent.",
  },
  { k: 'h2', t: 'Account Information' },
  { k: 'p', t: 'If you would at any time like to review or change the information in your account or terminate your account, you can:' },
  { k: 'li', t: 'Log in to your account settings and update your user account.' },
  { k: 'li', t: 'Contact us using the contact information provided.' },
  {
    k: 'p',
    t: 'Upon your request to terminate your account, we will deactivate or delete your account and information from our active databases. However, we may retain some information in our files to prevent fraud, troubleshoot problems, assist with any investigations, enforce our legal terms and/or comply with applicable legal requirements.',
  },
  { k: 'p', t: 'If you have questions or comments about your privacy rights, you may email us at selahsupport.app@gmail.com.' },

  { k: 'h1', t: '12. CONTROLS FOR DO-NOT-TRACK FEATURES' },
  {
    k: 'p',
    t: "Most web browsers and some mobile operating systems and mobile applications include a Do-Not-Track ('DNT') feature or setting you can activate to signal your privacy preference not to have data about your online browsing activities monitored and collected. At this stage, no uniform technology standard for recognising and implementing DNT signals has been finalised. As such, we do not currently respond to DNT browser signals or any other mechanism that automatically communicates your choice not to be tracked online. If a standard for online tracking is adopted that we must follow in the future, we will inform you about that practice in a revised version of this Privacy Notice.",
  },
  {
    k: 'p',
    t: 'California law requires us to let you know how we respond to web browser DNT signals. Because there currently is not an industry or legal standard for recognising or honouring DNT signals, we do not respond to them at this time.',
  },

  { k: 'h1', t: '13. DO UNITED STATES RESIDENTS HAVE SPECIFIC PRIVACY RIGHTS?' },
  {
    k: 'em',
    t: 'In Short: If you are a resident of California, Colorado, Connecticut, Delaware, Florida, Indiana, Iowa, Kentucky, Maryland, Minnesota, Montana, Nebraska, New Hampshire, New Jersey, Oregon, Rhode Island, Tennessee, Texas, Utah, or Virginia, you may have the right to request access to and receive details about the personal information we maintain about you and how we have processed it, correct inaccuracies, get a copy of, or delete your personal information.',
  },
  { k: 'h2', t: 'Categories of Personal Information We Collect' },
  { k: 'p', t: 'The list below shows the categories of personal information we have collected in the past twelve (12) months, and whether we collect each:' },
  { k: 'li', t: 'A. Identifiers (contact details, IP address, email address, account name) — YES' },
  { k: 'li', t: 'B. Personal information as defined in the California Customer Records statute — YES' },
  { k: 'li', t: 'C. Protected classification characteristics under state or federal law — NO' },
  { k: 'li', t: 'D. Commercial information — NO' },
  { k: 'li', t: 'E. Biometric information — NO' },
  { k: 'li', t: 'F. Internet or other similar network activity — YES' },
  { k: 'li', t: 'G. Geolocation data — NO' },
  { k: 'li', t: 'H. Audio, electronic, sensory, or similar information — NO' },
  { k: 'li', t: 'I. Professional or employment-related information — NO' },
  { k: 'li', t: 'J. Education information — NO' },
  { k: 'li', t: 'K. Inferences drawn from collected personal information — NO' },
  { k: 'li', t: 'L. Sensitive personal information (religious or philosophical beliefs, and account login information) — YES' },
  {
    k: 'p',
    t: 'We only collect sensitive personal information, as defined by applicable privacy laws or the purposes allowed by law or with your consent. We do not collect or process sensitive personal information for the purpose of inferring characteristics about you.',
  },
  { k: 'h2', t: 'Your Rights' },
  { k: 'p', t: 'You have rights under certain US state data protection laws. However, these rights are not absolute, and in certain cases, we may decline your request as permitted by law. These rights include:' },
  { k: 'li', t: 'Right to know whether or not we are processing your personal data' },
  { k: 'li', t: 'Right to access your personal data' },
  { k: 'li', t: 'Right to correct inaccuracies in your personal data' },
  { k: 'li', t: 'Right to request the deletion of your personal data' },
  { k: 'li', t: 'Right to obtain a copy of the personal data you previously shared with us' },
  { k: 'li', t: 'Right to non-discrimination for exercising your rights' },
  {
    k: 'li',
    t: 'Right to opt out of the processing of your personal data if it is used for targeted advertising, the sale of personal data, or profiling in furtherance of decisions that produce legal or similarly significant effects',
  },
  { k: 'h2', t: 'How to Exercise Your Rights' },
  {
    k: 'p',
    t: 'To exercise these rights, you can contact us by submitting a data subject access request, by emailing us at selahsupport.app@gmail.com, through in-app support, or by referring to the contact details at the bottom of this document. Under certain US state data protection laws, you can designate an authorised agent to make a request on your behalf.',
  },
  {
    k: 'p',
    t: 'Request Verification. Upon receiving your request, we will need to verify your identity to determine you are the same person about whom we have the information in our system. We will only use personal information provided in your request to verify your identity or authority to make the request.',
  },
  {
    k: 'p',
    t: 'Appeals. Under certain US state data protection laws, if we decline to take action regarding your request, you may appeal our decision by emailing us at selahsupport.app@gmail.com. If your appeal is denied, you may submit a complaint to your state attorney general.',
  },

  { k: 'h1', t: '14. DO WE MAKE UPDATES TO THIS NOTICE?' },
  { k: 'em', t: 'In Short: Yes, we will update this notice as necessary to stay compliant with relevant laws.' },
  {
    k: 'p',
    t: "We may update this Privacy Notice from time to time. The updated version will be indicated by an updated 'Revised' date at the top of this Privacy Notice. If we make material changes to this Privacy Notice, we may notify you either by prominently posting a notice of such changes or by directly sending you a notification. We encourage you to review this Privacy Notice frequently to be informed of how we are protecting your information.",
  },

  { k: 'h1', t: '15. HOW CAN YOU CONTACT US ABOUT THIS NOTICE?' },
  { k: 'p', t: 'If you have questions or comments about this notice, you may email us at selahsupport.app@gmail.com or contact us by post at:' },
  { k: 'p', t: 'Selah\nDubai\nUnited Arab Emirates' },

  { k: 'h1', t: '16. HOW CAN YOU REVIEW, UPDATE, OR DELETE THE DATA WE COLLECT FROM YOU?' },
  {
    k: 'p',
    t: 'Based on the applicable laws of your country or state of residence in the US, you may have the right to request access to the personal information we collect from you, details about how we have processed it, correct inaccuracies, or delete your personal information. You may also have the right to withdraw your consent to our processing of your personal information. These rights may be limited in some circumstances by applicable law. To request to review, update, or delete your personal information, please submit a data subject access request or contact us at selahsupport.app@gmail.com.',
  },
];
