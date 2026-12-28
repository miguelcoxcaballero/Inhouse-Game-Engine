# Mete en src/mundo/base.js la lista de capas de recursos/tex2 con su color medio. Uso: python3 herramientas/texturas/medias.py
import json, os, re
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); O = 'asfalto asfalto_viejo asfalto_grieta acera calcas hormigon tierra seca hierba ladrillo mamposteria panot terrazo baldosa zahorra grava encofrado hormigon_sucio adoquin sillar teja revoco estuco ladrillo_claro desconchado tierra_roja roca'.split()
F = {k: json.load(open(f'{R}/recursos/tex2/{k}.json')) for k in O if os.path.exists(f'{R}/recursos/tex2/{k}.json')}; f = f'{R}/src/mundo/base.js'; s = open(f).read()
s = re.sub(r'/\*medias\*/.*?/\*fin\*/', lambda m: '/*medias*/{ ' + ', '.join(f'{k}: [{", ".join(str(round(x, 3)) for x in v)}]' for k, v in F.items()) + ' }/*fin*/', s); open(f, 'w').write(s); print(len(F), [k for k in O if k not in F])
