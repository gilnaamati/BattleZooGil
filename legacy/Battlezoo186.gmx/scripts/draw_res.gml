var wf = global.gui_w;
var hf = global.gui_h;

with argument0
{
    draw_set_font(DD_42);
    
    draw_set_halign(align);
    draw_set_color(c_white);
    draw_text_transformed(x_energy,y_reserves,round(res_current),wf,hf,0);
    draw_set_color(global.ui_green);
    draw_text_transformed(x_energy,y_generates,round(res_supply+1),wf,hf,0);  
    draw_set_color(global.ui_red);
    draw_text_transformed(x_energy,y_usage,round(abs(res_usage)),wf,hf,0);
    
    draw_set_halign(fa_left);
    draw_set_color(my_col);
    draw_set_font(FH_M);
    draw_text_transformed(x_planets,y_planets,planets_conquered,wf,hf,0);
    
    draw_set_font(DD_18);
    draw_set_color(c_white);
    
    draw_set_halign(align2);
    draw_text_transformed(x_max_r,ty_max_r,round(res_max),wf,hf,0);
    draw_text_transformed(x_max_r,ty_added,round(res_supply) + round(res_usage/prod_factor) + 1,wf,hf,0);
    
    draw_sprite_ext(spr_prod,prod_state,x_prod,y_prod,wf,hf,0,c_white,1);
}