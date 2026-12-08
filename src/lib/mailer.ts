import nodemailer, { type Transporter } from "nodemailer";
import type Mail from "nodemailer/lib/mailer";

export interface MailerConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  fromName: string;
  adminNotifyEmail: string;
}

export function getMailerConfig(): MailerConfig {
  const host = (process.env.SMTP_HOST || "smtp.zoho.in").trim();
  const port = Number(process.env.SMTP_PORT || "465") || 465;
  const secureEnv = process.env.SMTP_SECURE?.trim().toLowerCase();
  const secure =
    secureEnv !== undefined ? secureEnv === "true" : port === 465;
  const user = (process.env.SMTP_USER || "").trim();
  const pass = process.env.SMTP_PASS || "";
  const fromName = (process.env.SMTP_FROM_NAME || "ELEGANT JOURNEYS").trim();
  const adminNotifyEmail = (
    process.env.ADMIN_NOTIFY_EMAIL || "sales@elegantjourneys.in"
  ).trim();

  return {
    host,
    port,
    secure,
    user,
    pass,
    fromName,
    adminNotifyEmail,
  };
}

export function isMailerConfigured(): boolean {
  const cfg = getMailerConfig();
  return Boolean(cfg.host && cfg.user && cfg.pass);
}

const globalForMailer = globalThis as unknown as {
  ejTransporter?: Transporter;
  ejTransporterKey?: string;
};

function getTransporter(): {
  transporter: Transporter;
  config: MailerConfig;
} {
  const config = getMailerConfig();
  if (!config.user || !config.pass) {
    throw new Error(
      "Email service is not configured. Set SMTP_USER and SMTP_PASS in environment variables."
    );
  }

  const key = `${config.host}:${config.port}:${config.secure}:${config.user}:${config.pass}`;
  if (!globalForMailer.ejTransporter || globalForMailer.ejTransporterKey !== key) {
    globalForMailer.ejTransporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: {
        user: config.user,
        pass: config.pass,
      },
      pool: true,
      maxConnections: 3,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
    globalForMailer.ejTransporterKey = key;
  }

  return { transporter: globalForMailer.ejTransporter, config };
}

export interface SendMailOptions {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

export async function sendMail(options: SendMailOptions) {
  const { transporter, config } = getTransporter();
  const mailOptions: Mail.Options = {
    from: `"${config.fromName}" <${config.user}>`,
    to: options.to,
    subject: options.subject,
    html: options.html,
    text: options.text,
    ...(options.replyTo ? { replyTo: options.replyTo } : {}),
  };

  return transporter.sendMail(mailOptions);
}
