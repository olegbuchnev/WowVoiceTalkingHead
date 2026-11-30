import copy
import hashlib
import importlib.util
from pathlib import Path
import unittest

spec=importlib.util.spec_from_file_location('browser_evidence',Path(__file__).resolve().parents[1]/'tools/import-wowhead-browser-evidence.py')
module=importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class BrowserEvidenceTests(unittest.TestCase):
    def bundle(self):
        html='<link rel="canonical" href="https://www.wowhead.com/forever/ru/npc=918"><h1>NPC</h1><a data-mv-type="1" data-mv-type-id="918" data-mv-display-id="1507"></a><script>linksButton.dataset.displayId = 1507;</script>'
        return {'schema':'talkinghead-wowhead-evidence-v1','requestedNPCs':[918,919], 'records':[
            {'npcID':918,'status':'verified','httpStatus':200,'url':'https://www.wowhead.com/forever/ru/npc=918',
             'evidenceHtml':html,'evidenceSHA256':hashlib.sha256(html.encode()).hexdigest()},
            {'npcID':919,'status':'unresolved','httpStatus':403}]}

    def test_partial_bundle_only_imports_confirmed_pages(self):
        verified=module.validate(self.bundle())
        self.assertEqual(len(verified),1)
        self.assertEqual(verified[0][0],918)
        self.assertEqual(verified[0][2]['displayID'],1507)

    def test_rejects_identity_corruption_and_duplicates(self):
        for field,value in [('npcID',919),('httpStatus',403),('url','https://www.wowhead.com/npc=918'),('evidenceSHA256','wrong')]:
            with self.subTest(field=field),self.assertRaises(ValueError):
                data=self.bundle();data['records'][0][field]=value;module.validate(data)
        data=self.bundle();data['records'][1]=copy.deepcopy(data['records'][0])
        with self.assertRaises(ValueError):module.validate(data)

    def test_conflicting_display_rejected_even_with_valid_hash(self):
        data=self.bundle();row=data['records'][0]
        row['evidenceHtml']=row['evidenceHtml'].replace('= 1507;', '= 1508;')
        row['evidenceSHA256']=hashlib.sha256(row['evidenceHtml'].encode()).hexdigest()
        with self.assertRaises(ValueError):module.validate(data)


if __name__=='__main__':unittest.main()
