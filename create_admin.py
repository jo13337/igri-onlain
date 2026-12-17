"""First-owner provisioning from a local console only."""
from getpass import getpass
from werkzeug.exceptions import HTTPException
import server
from core import connect, g, account, one

def create_owner(name, password):
    with server.app.app_context():
        g.db = connect()
        try:
            g.db.execute("BEGIN IMMEDIATE")
            if one("select 1 from users where role='Owner'"):
                raise ValueError("Owner already exists")
            user = account(name, password, "Owner")
            g.db.commit()
            return user
        finally:
            g.db.close()

if __name__ == "__main__":
    name = input("Owner name: ").strip()
    pw = getpass("Password (10+): ")
    if pw != getpass("Repeat: "):
        raise SystemExit("Mismatch")
    try:
        create_owner(name, pw)
    except (HTTPException, ValueError) as err:
        raise SystemExit(str(err))
    print("Owner created")
