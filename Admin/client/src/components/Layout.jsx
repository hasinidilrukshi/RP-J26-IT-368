import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import ProfilePanel from './ProfilePanel';
import { DataProvider } from '../context/DataContext';
import bg from '../assets/img/login-bg.jpg';

export default function Layout() {
  const { pathname } = useLocation();
  return (
    <DataProvider>
      <div className="backdrop" style={{ backgroundImage: `url(${bg})` }} />
      <div className="frame-wrap">
        <div className="frame">
          <Sidebar />
          <main className="main">
            <Topbar />
            <div className="content">
              <div className="page" key={pathname}>
                <Outlet />
              </div>
            </div>
          </main>
          <ProfilePanel />
        </div>
      </div>
    </DataProvider>
  );
}
