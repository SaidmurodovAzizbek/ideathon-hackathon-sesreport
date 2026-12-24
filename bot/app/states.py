from aiogram.fsm.state import State, StatesGroup


class ReportFlow(StatesGroup):
    location = State()
    store = State()
    new_store = State()
    photo_product = State()
    photo_date = State()
    video = State()
    product = State()
    expiry = State()
    confirm = State()
