"""RAD y el OCR de mentira, con las rutas y respuestas que espera el Gestor. Se manejan con archivos en /tmp/lectores: «rad_caido» y
«ocr_caido» los dan por caídos y «lento» trae cuántos segundos tarda cada lectura. Cada lectura queda anotada en «lecturas»."""
import json
import os
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

D = "/tmp/lectores"
RESPUESTA = {
    "rad": {"codigo": 200, "estado": "procesado", "frente": {"nombre": "PRUEBA", "curp": "XXXX000101HDFXXX00"}},
    "ocr": {
        "status": "ok",
        "backend": "ocr",
        "classification": {"document_type": "ine", "side": "anverso", "is_legible": True, "reason": ""},
        "data": {"nombre": "PRUEBA"},
        "issues": [],
        "message": "Leímos los datos del documento.",
    },
}


def servir(motor, puerto):
    class Lector(BaseHTTPRequestHandler):
        def contestar(self, codigo, cuerpo):
            datos = json.dumps(cuerpo).encode()
            self.send_response(codigo)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(datos)))
            self.end_headers()
            self.wfile.write(datos)

        def do_GET(self):
            self.contestar(503 if os.path.exists(f"{D}/{motor}_caido") else 200, {})

        def do_POST(self):
            self.rfile.read(int(self.headers.get("Content-Length", 0)))
            if motor == "rad" and self.headers.get("X-API-Key") != "llave-de-prueba":
                return self.contestar(401, {"estado": "llave inválida"})
            if os.path.exists(f"{D}/lento"):
                time.sleep(float(open(f"{D}/lento").read()))
            with open(f"{D}/lecturas", "a") as f:
                f.write(f"{motor} {self.path}\n")
            self.contestar(200, RESPUESTA[motor])

        def log_message(self, *_):
            pass

    ThreadingHTTPServer(("0.0.0.0", puerto), Lector).serve_forever()


os.makedirs(D, exist_ok=True)
threading.Thread(target=servir, args=("rad", 8102), daemon=True).start()
servir("ocr", 8105)
