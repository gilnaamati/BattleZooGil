var targets = argument0
 
enemy = "0";

if targets = "air"
{
    var enemy = global.ship_obj;
}
else if targets = "ground"
{
    var enemy = obj_planet_structure;
}
else if targets = "all"
{
    var enemy = obj_actor;
}
 
return enemy;   