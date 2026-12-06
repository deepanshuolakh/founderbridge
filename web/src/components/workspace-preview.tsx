"use client";

import { useState } from "react";

import { Icon } from "./icon";
import { WorkspaceShell } from "./workspace-shell";

const examples = [
  {
    id: "aarav",
    name: "Aarav Mehta",
    initials: "AM",
    company: "Forma Labs",
    letter: "f",
    role: "Co-founder & CTO",
    city: "Bengaluru",
    category: "AI & tools",
    color: "lilac",
    connection: "Developer tools",
    description:
      "Building AI tools that help small engineering teams spend more time creating.",
    reasons: [
      "Interest in developer tools",
      "React & TypeScript experience",
      "Early-stage team preference",
    ],
    opening:
      "I’m interested in how Forma Labs is making AI tools useful for small engineering teams. My recent work with React and TypeScript has made me particularly curious about the developer experience you’re building.",
  },
  {
    id: "kavya",
    name: "Kavya Rao",
    initials: "KR",
    company: "Folio",
    letter: "F",
    role: "Co-founder & CEO",
    city: "Mumbai",
    category: "Fintech",
    color: "peach",
    connection: "Product engineering",
    description:
      "Making everyday financial tools simpler and more approachable for independent workers.",
    reasons: [
      "Interest in consumer products",
      "Frontend engineering experience",
      "Preference for small teams",
    ],
    opening:
      "Folio’s focus on making financial tools approachable caught my attention. I enjoy building clear, accessible interfaces with React and would love to learn how your team approaches product engineering.",
  },
  {
    id: "rohan",
    name: "Rohan Das",
    initials: "RD",
    company: "Canopy",
    letter: "c",
    role: "Founder",
    city: "Pune",
    category: "Climate",
    color: "sage",
    connection: "Purpose-led products",
    description:
      "Helping local businesses understand their footprint and take practical climate action.",
    reasons: [
      "Interest in climate products",
      "Experience building web tools",
      "Early-stage team preference",
    ],
    opening:
      "I’m curious about Canopy’s work helping local businesses take practical climate action. I enjoy turning complex information into useful web tools and would love to learn about the challenges your team is working on.",
  },
];
const categories = ["All founders", "AI & tools", "Fintech", "Climate"];
export default function WorkspacePreview() {
  const [category, setCategory] = useState("All founders");
  const [selectedId, setSelectedId] = useState("aarav");
  const [copyStatus, setCopyStatus] = useState("");
  const selected = examples.find((person) => person.id === selectedId)!;
  const visible = examples.filter(
    (person) => category === "All founders" || person.category === category,
  );
  const subject = `A quick hello — interested in ${selected.company}`;
  const email = `Hi ${selected.name.split(" ")[0]},\n\n${selected.opening}\n\nWould you be open to a short conversation about your work and where I might contribute?\n\nThanks,\nYour name`;

  function changeCategory(next: string) {
    setCategory(next);
    const first = examples.find(
      (person) => next === "All founders" || person.category === next,
    )!;
    if (next !== "All founders") setSelectedId(first.id);
    setCopyStatus("");
  }

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(`Subject: ${subject}\n\n${email}`);
      setCopyStatus("Example email copied.");
    } catch {
      setCopyStatus(
        "Couldn’t copy automatically. Select the email text to copy it.",
      );
    }
  }

  return (
    <WorkspaceShell page="demo">
      <main id="main" className="main-content">
        <section id="overview" className="hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="eyebrow">
              <span />
              LESS COLD. MORE CONNECTION.
            </p>
            <h1 id="hero-title">
              Your next chapter
              <br />
              starts with a <em>hello.</em>
            </h1>
            <p className="hero-description">
              Find founders building things you care about.
              <br className="desktop-break" /> Lead with your story. Make a
              meaningful first move.
            </p>
            <div className="hero-actions">
              <a className="button button-primary" href="/profile">
                Build your profile <Icon name="arrow" size={18} />
              </a>
              <a className="quiet-link" href="#workflow">
                How it works <span>↗</span>
              </a>
            </div>
            <p className="hero-footnote">
              <Icon name="globe" size={14} /> Built around the Indian startup
              ecosystem
            </p>
          </div>
          <div className="connection-art" aria-hidden="true">
            <div className="art-grid" />
            <span className="art-caption">SMALL WORLD. BIG POSSIBILITIES.</span>
            <div className="orbit orbit-one" />
            <div className="orbit orbit-two" />
            <div className="orbit orbit-three" />
            <div className="orbit-center">
              you<span>your next chapter</span>
            </div>
            <div className="art-person person-one">AM</div>
            <div className="art-person person-two">KR</div>
            <div className="art-person person-three">RD</div>
            <span className="connection-tag tag-one">
              <span />
              Shared curiosity
            </span>
            <span className="connection-tag tag-two">
              <Icon name="spark" size={12} /> A little common ground
            </span>
            <span className="art-star star-one">✳</span>
            <span className="art-star star-two">+</span>
            <div className="art-bottom">
              <span>People, not just profiles.</span>
              <Icon name="arrow" size={20} />
            </div>
          </div>
        </section>

        <section
          id="workflow"
          className="workflow-section"
          aria-labelledby="workflow-heading"
        >
          <div className="section-heading">
            <div>
              <p className="eyebrow">THE APPROACH</p>
              <h2 id="workflow-heading">A thoughtful way in.</h2>
            </div>
            <span className="section-aside">
              Three steps. One real connection.
            </span>
          </div>
          <ol className="workflow-grid">
            <li className="workflow-card">
              <div className="workflow-card-top">
                <span className="step-number">01</span>
                <span className="step-icon peach">
                  <Icon name="people" />
                </span>
              </div>
              <h3>Start with your story</h3>
              <p>
                Your skills, experience and interests.
                <br />
                The things that make you, you.
              </p>
              <span className="step-detail">
                A background beyond a résumé <Icon name="arrow" size={15} />
              </span>
            </li>
            <li className="workflow-card">
              <div className="workflow-card-top">
                <span className="step-number">02</span>
                <span className="step-icon lilac">
                  <Icon name="spark" />
                </span>
              </div>
              <h3>Find your common ground</h3>
              <p>
                Meet relevant founders, with a clear
                <br />
                reason behind every connection.
              </p>
              <span className="step-detail">
                Relevance you can understand <Icon name="arrow" size={15} />
              </span>
            </li>
            <li className="workflow-card">
              <div className="workflow-card-top">
                <span className="step-number">03</span>
                <span className="step-icon sage">
                  <Icon name="mail" />
                </span>
              </div>
              <h3>Make it personal</h3>
              <p>
                A considered first email.
                <br />
                Reviewed by you. In your own voice.
              </p>
              <span className="step-detail">
                You always have the final say <Icon name="arrow" size={15} />
              </span>
            </li>
          </ol>
        </section>

        <section
          id="matches"
          className="explore-section"
          aria-labelledby="matches-heading"
        >
          <div className="section-heading">
            <div>
              <p className="eyebrow">A GLIMPSE OF YOUR WORKSPACE</p>
              <h2 id="matches-heading">
                People worth a hello<span className="coral-text">.</span>
              </h2>
            </div>
            <span className="sample-label">FICTIONAL EXAMPLES</span>
          </div>
          <p className="section-description">
            Try a filter, select a founder, and see the example email change.
          </p>
          <div className="preview-disclosure">
            <Icon name="spark" size={16} />
            <span>
              Interactive design sample · People, companies and background
              details below are fictional. No AI generation or sending is
              connected.
            </span>
          </div>
          <div className="explore-grid">
            <div className="founders-panel">
              <div
                className="filter-bar"
                role="group"
                aria-label="Filter sample founders by sector"
              >
                {categories.map((item) => (
                  <button
                    key={item}
                    className={`filter-chip ${category === item ? "selected" : ""}`}
                    aria-pressed={category === item}
                    onClick={() => changeCategory(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
              <div className="founder-list" aria-label="Sample founders">
                {visible.map((person) => (
                  <button
                    key={person.id}
                    className={`founder-row ${selectedId === person.id ? "selected" : ""}`}
                    onClick={() => {
                      setSelectedId(person.id);
                      setCopyStatus("");
                    }}
                    aria-pressed={selectedId === person.id}
                    aria-controls="email-preview"
                  >
                    <span className={`founder-avatar ${person.color}`}>
                      {person.initials}
                    </span>
                    <span className="founder-info">
                      <strong>{person.name}</strong>
                      <span>
                        {person.role} <span className="middot">·</span>{" "}
                        {person.company}
                      </span>
                      <span className="founder-meta">
                        {person.city} <span>↗ {person.connection}</span>
                      </span>
                    </span>
                    <Icon name="arrow" size={18} />
                  </button>
                ))}
              </div>
              <div className="sample-context">
                <span className="context-dot" />
                <span>
                  Example background: React, TypeScript & a curiosity for
                  startups.
                </span>
              </div>
              <div className="founder-detail">
                <div className={`company-mark ${selected.color}`}>
                  {selected.letter}
                </div>
                <div>
                  <span className="detail-label">
                    A LITTLE ABOUT {selected.company.toUpperCase()}
                  </span>
                  <p>{selected.description}</p>
                </div>
              </div>
              <div className="match-reasons">
                <span className="detail-label">EXAMPLE COMMON GROUND</span>
                <div>
                  {selected.reasons.map((reason) => (
                    <span key={reason}>
                      <Icon name="check" size={12} />
                      {reason}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <aside
              id="email-preview"
              className="email-panel"
              aria-labelledby="email-heading"
            >
              <div className="email-panel-heading">
                <span className="email-icon">
                  <Icon name="mail" size={18} />
                </span>
                <div>
                  <h3 id="email-heading">A more personal first email</h3>
                  <span>Illustrative draft · selected example</span>
                </div>
                <span className="draft-indicator" />
              </div>
              <div className="email-recipient">
                <span>TO</span>
                <span className={`tiny-avatar ${selected.color}`}>
                  {selected.initials}
                </span>
                <strong>{selected.name}</strong>
              </div>
              <div className="email-subject">
                <span>SUBJECT</span>
                <strong>{subject}</strong>
              </div>
              <div className="email-body" aria-live="polite" aria-atomic="true">
                {email}
              </div>
              <div className="email-actions">
                <span>
                  <Icon name="check" size={14} /> Your voice. Your final say.
                </span>
                <button className="copy-button" onClick={copyEmail}>
                  <Icon name="copy" size={15} />
                  Copy example
                </button>
              </div>
              <p className="copy-status" role="status">
                {copyStatus}
              </p>
            </aside>
          </div>
        </section>
        <footer className="page-footer">
          <span>
            <span className="footer-star" aria-hidden="true">
              ✳
            </span>{" "}
            A good introduction can change what comes next.
          </span>
          <span>
            Proofr Outreach <span className="middot">·</span> Step 02 / Design
            preview
          </span>
        </footer>
      </main>
    </WorkspaceShell>
  );
}
