import { Outlet } from 'react-router';

import SessionNotice from '../auth/SessionNotice';
import ChatWidget from './ChatWidget';
import Footer from './Footer';
import Navbar from './Navbar';

export default function Layout() {
  return (
    <div className="layout">
      <Navbar />
      <SessionNotice />
      <main className="container">
        <Outlet />
      </main>
      <Footer />
      <ChatWidget />
    </div>
  );
}
