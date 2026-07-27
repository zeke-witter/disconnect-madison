export type EmailDraft = {
    id: string;
    subject: string;
    preview_text: string;
    body_markdown: string;
    cta_text: string | null;
    cta_url: string | null;
    body_html: string;
    event_id: string | null;
    event_title: string | null;
    status: 'draft' | 'sent';
    created_at: string;
    sent_at: string | null;
};

export type EventRegistration = {
    id: string;
    event_id: string;
    name: string;
    email: string;
    guest_count: number;
    cancellation_token: string;
    waitlisted: boolean;
    cancelled: boolean;
    created_at: string;
};

export type NewsletterSubscriber = {
    id: string;
    email: string;
    source: string;
    created_at: string;
};

export type NewsArticleActionState = {
    success: boolean;
    message: string;
    needsManual?: boolean;
    url?: string;
    title?: string;
};

export type EventRow = {
    id: string;
    slug: string;
    title: string;
    description: string;
    date: string;
    end_date: string | null;
    location_name: string;
    location_address: string | null;
    registration_required: boolean;
    allow_guests: boolean;
    capacity: number | null;
    cover_image_url: string | null;
    published: boolean;
    created_at: string;
    updated_at: string;
};
