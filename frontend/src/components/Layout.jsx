import { Outlet } from 'react-router';

import SessionNotice from '../auth/SessionNotice';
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
    </div>
  );
}
