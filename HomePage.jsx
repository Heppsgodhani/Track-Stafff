import React from 'react';
import { Link } from 'react-router-dom';
import './client/src/styles/home.css';

export default function HomePage() {
  return (
    <div className="home-page">
      {/* Navigation */}
      <nav className="home-nav">
        <div className="home-container home-nav-inner">
          <Link to="/" className="home-brand">
            <img src="/img/TSlogo.png" className="home-logo-img" alt="Track-Staff Logo" />
            <span className="home-logo">Track-Staff</span>
          </Link>
          <ul className="home-nav-links">
            <li><a href="#about">About</a></li>
            <li><a href="#features">Features</a></li>
            <li className="home-btn-group">
              <Link to="/login" className="home-btn-box">Admin Login</Link>
              <Link to="/employee-login" className="home-btn-box">Employee Login</Link>
            </li>
          </ul>
        </div>
      </nav>

      {/* About */}
      <section id="about" className="home-section">
        <div className="home-container home-about-wrap">
          <h2>About</h2>
          <p>
            Track Staff is a smart and reliable staff management system designed to make all staff
            management easier, faster, and more efficient. Our platform helps manage all employees,
            monitor staff attendance, assign duties, organize work schedules, and keep track of
            daily activities. It provides an easy way to maintain employee records, manage staff
            responsibilities, and improve overall work efficiency. Whether it is managing workers,
            supervisors, cleaners, or other employees, Track Staff helps keep everything organized
            in one place. Our goal is to simplify staff management, save time, reduce manual work,
            and ensure smooth operations through a simple and user-friendly system.
          </p>
          <img src="/img/aboutgraph.png" alt="About Track-Staff" />
        </div>
      </section>

      {/* Features */}
      <section id="features" className="home-section home-section-alt">
        <div className="home-container">
          <h2>Features</h2>
          <div className="home-features">
            <div className="home-feature">
              <h3>Employee Records</h3>
              <p>Manage and maintain all your employee details and records effortlessly.</p>
            </div>
            <div className="home-feature">
              <h3>Performance Tracking</h3>
              <p>Monitor and analyze employee performance with detailed reports.</p>
            </div>
            <div className="home-feature">
              <h3>Payroll Management</h3>
              <p>Effortlessly manage employee salaries, deductions, and generate payroll reports.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="home-footer">
        <div className="home-container">
          <p>© 2026 Track-Staff. Built with care.</p>
        </div>
      </footer>
    </div>
  );
}
