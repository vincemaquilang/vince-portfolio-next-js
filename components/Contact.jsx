'use client';

import { useState } from 'react';
import { useEmail } from './useEmail';

function validateEmail(email) {
  return /\S+@\S+\.\S+/.test(email);
}

const WEB3FORMS_ACCESS_KEY = process.env.NEXT_PUBLIC_WEB3FORMS_ACCESS_KEY;

export default function Contact() {
  const email = useEmail();
  const [form, setForm] = useState({ name: '', email: '', comments: '' });
  const [toast, setToast] = useState(null); // { type: 'danger'|'success', text }
  const [sending, setSending] = useState(false);

  const showToast = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  };

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const sendEmail = async (formEl) => {
    // Honeypot: bots tend to fill every input, humans never see this field.
    if (formEl.botcheck?.checked) return;

    if (!form.name) return showToast('danger', 'Name is required');
    if (!form.email) return showToast('danger', 'Email is required');
    if (!validateEmail(form.email)) return showToast('danger', 'Email is not valid');
    if (!form.comments) return showToast('danger', 'Message is required');

    if (!WEB3FORMS_ACCESS_KEY) {
      showToast('danger', 'Form is not configured yet. Please email me directly.');
      return;
    }

    setSending(true);
    try {
      const res = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          access_key: WEB3FORMS_ACCESS_KEY,
          subject: `Portfolio inquiry from ${form.name}`,
          from_name: form.name,
          name: form.name,
          email: form.email,
          message: form.comments,
        }),
      });
      const data = await res.json();

      if (data.success) {
        showToast('success', "Message sent! I'll get back to you soon.");
        setForm({ name: '', email: '', comments: '' });
      } else {
        showToast('danger', data.message || 'Something went wrong, please try again.');
      }
    } catch {
      showToast('danger', 'Something went wrong, please try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <section id="contact" className="section pp-scrollable contact">
      <div className="display-table">
        <div className="display-content">
          <div className="container">
            <div className="row">
              <div className="title-small">
                <p className="text-dark">Get in Touch</p>
              </div>
              <div className="col-lg-12">
                <div className="text-left">
                  <h2 className="text-dark">
                    Get <span className="base-color">In Touch</span>
                  </h2>
                  <p className="text-muted mx-auto section-subtitle mt-3">
                    Feel free to contact me any time
                  </p>
                </div>
              </div>
            </div>
            <div className="row mt-5">
              <div className="col-lg-6 text-left">
                <div className="contact-form">
                  <h6 className="font-weight-semibold">Let&rsquo;s work together</h6>
                  <p className="text-muted mt-3">
                    Need a .NET back-office system, an AI feature in your app, or a
                    cleaner, faster UI? Tell me what you&rsquo;re building and I&rsquo;ll
                    get back to you.
                  </p>
                  <div className="mt-4">
                    <p className="mt-2 font-weight-bold">
                      {' '}
                      Address : <span className="text-muted">Day-as, Cordova, Cebu</span>
                    </p>
                    <p className="mt-2 font-weight-bold">
                      {' '}
                      Phone : <span className="text-muted"> +639-323-046-874</span>
                    </p>
                    <p className="mt-2 font-weight-bold">
                      {' '}
                      Email :{' '}
                      <a href={email ? `mailto:${email}` : '#'} className="text-muted">
                        {email || '[Email Protected]'}
                      </a>
                    </p>
                    <p className="mt-2 font-weight-bold">
                      {' '}
                      Web :{' '}
                      <span className="text-muted">https://vincemaquilang.web.app/</span>
                    </p>
                  </div>
                </div>
              </div>
              <div className="col-lg-6 text-left">
                <h6 className="font-weight-semibold">How can I help you?</h6>
                <form
                  id="contactForm"
                  className="form mt-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendEmail(e.target);
                  }}
                >
                  <input
                    type="checkbox"
                    name="botcheck"
                    tabIndex="-1"
                    autoComplete="off"
                    style={{ display: 'none' }}
                  />
                  <div className="row">
                    <div className="col-lg-12 form-item">
                      <div className="form-group">
                        <input
                          name="name"
                          id="name"
                          type="text"
                          className="form-control"
                          placeholder="Your Name*"
                          value={form.name}
                          onChange={handleChange}
                          required
                        />
                      </div>
                    </div>
                    <div className="col-lg-12 form-item">
                      <div className="form-group">
                        <input
                          name="email"
                          id="email"
                          type="email"
                          className="form-control"
                          placeholder="Your Email*"
                          value={form.email}
                          onChange={handleChange}
                          required
                        />
                      </div>
                    </div>
                    <div className="col-12 form-item">
                      <div className="form-group">
                        <textarea
                          name="comments"
                          id="comments"
                          rows="2"
                          className="form-control h-auto"
                          placeholder="Your message..."
                          value={form.comments}
                          onChange={handleChange}
                        ></textarea>
                      </div>
                    </div>
                    <div className="col-sm-12 mt-1 text-left">
                      <button
                        type="submit"
                        className="pill-button"
                        id="submit-btn"
                        disabled={sending}
                      >
                        {sending ? (
                          <>
                            <span className="spinner-border spinner-border-sm"></span>{' '}
                            Sending...
                          </>
                        ) : (
                          'Send Message'
                        )}
                      </button>
                      <div
                        id="message"
                        className={`toast text-white shadow-none border-0 ${
                          toast ? `show bg-${toast.type}` : ''
                        }`}
                        role="alert"
                        aria-live="assertive"
                        aria-atomic="true"
                      >
                        <div className="toast-body d-inline-block">
                          {toast?.text}
                        </div>
                        <button
                          type="button"
                          className="pr-3 close"
                          aria-label="Close"
                          onClick={() => setToast(null)}
                        >
                          <span
                            aria-hidden="true"
                            className="lni-close size-xs text-white"
                          ></span>
                        </button>
                      </div>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
