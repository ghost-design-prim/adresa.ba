"""The demo listings from the design, put in an empty database at first start (turn off with SEED_DEMO=false)."""
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..models import Listing

LOGAVINA = ("Renovirani trosoban stan u srcu Starog Grada, korak od Baščaršije. Visoki plafoni i originalni parket "
            "iz 1929. sačuvani uz kroz renovaciju 2021. godine, uz potpuno novu instalaciju i kupatilo. Dnevni "
            "boravak gleda na mirno unutrašnje dvorište.")

# addr, deal, mun, type, price, m2, rooms, floor, photo, vidik
DEMO = [
    ("Logavina, Stari Grad", "prodaja", "stari-grad", "stan", 245000, 72, 3, "2. sprat", "p1", 24),
    ("Grbavica, Novo Sarajevo", "prodaja", "novo-sarajevo", "stan", 185000, 58, 2, "4. sprat", "p2", 31),
    ("Marijin Dvor, Centar", "prodaja", "centar", "stan", 320000, 95, 3, "1. sprat", "p3", 19),
    ("Ilidža, kuća s baštom", "prodaja", "ilidza", "kuca", 410000, 140, 5, "2 sprata", "p4", 42),
    ("Ciglane, Centar", "prodaja", "centar", "stan", 275000, 80, 3, "3. sprat", "p5", 27),
    ("Dobrinja, Novi Grad", "prodaja", "novi-grad", "stan", 145000, 54, 2, "6. sprat", "p6", 18),
    ("Alipašino Polje, Novi Grad", "prodaja", "novi-grad", "stan", 132000, 56, 2, "9. sprat", "p7", 22),
    ("Bjelave, Centar", "prodaja", "centar", "stan", 210000, 61, 2, "prizemlje", "p8", 25),
    ("Vratnik, Stari Grad", "prodaja", "stari-grad", "kuca", 265000, 110, 4, "2 etaže", "p5", 33),
    ("Vogošća, centar", "prodaja", "vogosca", "stan", 118000, 52, 2, "3. sprat", "p6", 15),
    ("Hrasno, Novo Sarajevo", "prodaja", "novo-sarajevo", "stan", 172000, 60, 2, "5. sprat", "p7", 21),
    ("Breka, Centar", "prodaja", "centar", "stan", 298000, 85, 3, "2. sprat", "p8", 29),
    ("Stup, Ilidža", "prodaja", "ilidza", "stan", 155000, 62, 2, "4. sprat", "p1", 17),
    ("Ferhadija, Centar", "prodaja", "centar", "poslovni", 520000, 85, 3, "prizemlje", "p8", 30),
    ("Stup, poslovni objekat", "prodaja", "ilidza", "poslovni", 240000, 140, 5, "prizemlje + sprat", "p5", 20),
    ("Grbavica, dvosoban", "najam", "novo-sarajevo", "stan", 850, 55, 2, "3. sprat", "p2", 18),
    ("Otoka, jednosoban", "najam", "novi-grad", "stan", 650, 48, 1, "4. sprat", "p6", 14),
    ("Centar, kod Katedrale", "najam", "centar", "stan", 1200, 70, 2, "2. sprat", "p3", 26),
    ("Ilidža, namještena kuća", "najam", "ilidza", "kuca", 1500, 120, 4, "2 etaže", "p4", 22),
    ("Titova, lokal", "najam", "centar", "poslovni", 2200, 95, 2, "prizemlje", "p7", 24),
    ("Pofalići, kancelarije", "najam", "novo-sarajevo", "poslovni", 900, 60, 2, "prizemlje", "p1", 16),
]


def seed_demo(db: Session) -> None:
    if db.scalar(select(func.count()).select_from(Listing)):
        return
    for i, (addr, deal, mun, type_, price, m2, rooms, floor, photo, vidik) in enumerate(DEMO):
        db.add(Listing(addr=addr, deal=deal, mun=mun, type=type_, price=price, m2=m2, rooms=rooms, floor=floor,
                       photo=photo, vidik=vidik, description=LOGAVINA if i == 0 else None,
                       featured=i if i < 4 else None))
    db.commit()
